(() => {
    /* Membership prices and eligibility always come from the server. */
    if (!document.querySelector('script[src="theme-loader.js"]')) {
        const theme = document.createElement('script');
        theme.src = 'theme-loader.js';
        document.head.appendChild(theme);
    }

    const ALLOWED_PLAN_IDS = new Set(['rider-monthly', 'rider-yearly', 'owner-monthly', 'owner-yearly']);
    const memberUser = (() => {
        try { return JSON.parse(localStorage.getItem('user') || 'null'); }
        catch { return null; }
    })();
    const memberState = { plans: [], subscriptions: [], configured: false, paymentMode: 'unconfigured', busy: false };
    const memberMoney = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value);
    const memberDate = value => new Date(value).toLocaleDateString('en-IN');
    const memberPlanName = name => String(name || '').replace(/\bRider\b/gi, 'User').replace(/\bPartner\b/gi, 'Bike Owner');
    const isOwnerRole = user => Boolean(user && (user.accountType === 'owner' || ['pending', 'approved'].includes(user.ownerStatus)));
    const isValidActive = sub => Boolean(sub && sub.status === 'active' && (!sub.expiresAt || new Date(sub.expiresAt).getTime() > Date.now()));

    function memberMessage(message) {
        const el = document.getElementById('message');
        if (el) el.textContent = message;
    }

    async function memberApi(path, method = 'GET', body) {
        const response = await fetch(`/api/${path}`, {
            method,
            headers: {
                'Content-Type': 'application/json',
                ...(memberUser?.token ? { Authorization: `Bearer ${memberUser.token}` } : {})
            },
            ...(body ? { body: JSON.stringify(body) } : {})
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Unable to load memberships.');
        return data;
    }

    function memberElement(tag, text, className) {
        const element = document.createElement(tag);
        element.textContent = text;
        if (className) element.className = className;
        return element;
    }

    function filterPlansForRole(plans) {
        const canonical = (Array.isArray(plans) ? plans : []).filter(plan => plan && ALLOWED_PLAN_IDS.has(plan._id) && plan.enabled !== false);
        if (!memberUser || memberUser.role === 'admin') return canonical;
        const targetAudience = isOwnerRole(memberUser) ? 'owner' : 'rider';
        return canonical.filter(plan => plan.audience === targetAudience);
    }

    function memberRender() {
        const plansEl = document.getElementById('plans');
        if (!plansEl) return;
        plansEl.replaceChildren();

        const visiblePlans = filterPlansForRole(memberState.plans);
        plansEl.classList.toggle('membership-grid--four', visiblePlans.length > 2);

        const subtitle = document.getElementById('membership-subtitle');
        if (subtitle) {
            if (memberUser && memberUser.role !== 'admin') {
                subtitle.textContent = isOwnerRole(memberUser)
                    ? 'Bike Owner plans give you monthly or yearly publishing credits for your approved bikes.'
                    : 'User plans give you monthly or yearly credits to publish shared rides.';
            } else {
                subtitle.textContent = 'Choose a User or Bike Owner membership plan tailored to your account.';
            }
        }

        visiblePlans.forEach(plan => {
            const card = memberElement('article', '', 'membership-card');
            card.append(
                memberElement('h2', memberPlanName(plan.name)),
                memberElement('div', memberMoney(plan.price), 'membership-price'),
                memberElement('p', `One payment / ${plan.period === 'monthly' ? 'month' : 'year'}`),
                memberElement(
                    'p',
                    plan.audience === 'owner'
                        ? `${plan.rideLimit} rides to publish from your approved bikes and advertise in the ride marketplace during this term.`
                        : `${plan.rideLimit} rides to publish and advertise in the ride marketplace during this term.`
                )
            );

            const activeThisPlan = memberState.subscriptions.find(sub => sub.planId === plan._id && isValidActive(sub));
            const activeOtherInAudience = memberState.subscriptions.find(
                sub => ALLOWED_PLAN_IDS.has(sub.planId) && sub.audience === plan.audience && sub.planId !== plan._id && isValidActive(sub)
            );
            const pendingThisPlan = memberState.subscriptions.find(sub => sub.planId === plan._id && sub.status === 'pending');
            const pendingOtherInAudience = memberState.subscriptions.find(
                sub => ALLOWED_PLAN_IDS.has(sub.planId) && sub.audience === plan.audience && sub.status === 'pending' && sub.planId !== plan._id
            );

            let label = 'Subscribe Now';
            let disabled = memberState.busy;
            if (activeThisPlan) {
                label = 'Membership Active';
                disabled = true;
            } else if (pendingThisPlan) {
                label = 'Resume Payment';
                disabled = memberState.busy || !memberState.configured;
            } else if (!memberUser) {
                label = 'Subscribe Now';
                disabled = memberState.busy;
            } else if (!memberState.configured) {
                label = 'Payments Unavailable';
                disabled = true;
            } else if (activeOtherInAudience) {
                label = 'Active Plan Exists';
                disabled = true;
            } else if (pendingOtherInAudience) {
                label = 'Pending Checkout Exists';
                disabled = true;
            }

            const button = memberElement('button', label, activeThisPlan ? 'is-active-plan' : '');
            button.type = 'button';
            button.disabled = disabled;
            button.addEventListener('click', () => void memberCheckout(plan));
            card.append(button);
            plansEl.append(card);
        });

        if (!plansEl.children.length) {
            plansEl.append(memberElement('p', 'No membership plans are available right now.', 'membership-empty'));
        }

        const mine = document.getElementById('my-memberships');
        if (mine) {
            mine.replaceChildren();
            memberState.subscriptions
                .filter(sub => ALLOWED_PLAN_IDS.has(sub.planId) && isValidActive(sub))
                .forEach(sub => {
                    const card = memberElement('article', '', 'membership-card');
                    card.append(
                        memberElement('h2', memberPlanName(sub.name)),
                        memberElement('p', `Active until ${memberDate(sub.expiresAt)}`, 'membership-status'),
                        memberElement('p', `${sub.ridesRemaining} of ${sub.rideLimit} publishing credits remaining`)
                    );
                    mine.append(card);
                });
        }

        const history = document.getElementById('history');
        if (history) {
            history.replaceChildren();
            if (memberState.subscriptions.length) history.append(memberElement('h2', 'Your membership history'));
            memberState.subscriptions.forEach(sub => {
                history.append(
                    memberElement(
                        'p',
                        `${memberPlanName(sub.name)} · ${sub.status} · ${memberMoney(sub.price)}${sub.expiresAt ? ` · expires ${memberDate(sub.expiresAt)}` : ''}`,
                        'membership-history'
                    )
                );
            });
        }
    }

    async function memberCheckout(plan) {
        if (!memberUser) {
            location.href = 'auth.html';
            return;
        }
        memberState.busy = true;
        memberRender();
        memberMessage('Preparing secure checkout…');
        try {
            const order = await memberApi('subscriptions/checkout', 'POST', { planId: plan._id });
            if (order.status === 'captured') {
                memberMessage('Payment verified. Your membership is active.');
                return;
            }
            if (order.status === 'authorized') {
                memberMessage('Payment is awaiting capture. Check again shortly.');
                return;
            }
            const result = await window.RBikeCheckout.open({
                key: order.keyId,
                amount: order.amount,
                currency: order.currency,
                name: 'RBikes',
                description: order.name,
                order_id: order.orderId,
                prefill: { name: memberUser.fullname, email: memberUser.email, contact: memberUser.phone },
                theme: { color: '#0E7A45' }
            });
            const verified = await memberApi('payments/verify', 'POST', result);
            memberMessage(
                verified.status === 'captured'
                    ? 'Payment verified. Your membership is active.'
                    : verified.status === 'failed'
                        ? 'Payment failed. You can resume checkout.'
                        : 'Payment is awaiting capture. Check again shortly.'
            );
        } catch (error) {
            memberMessage(error.message);
        } finally {
            memberState.busy = false;
            await memberLoad(false);
        }
    }

    function memberAdmin() {
        if (memberUser?.role !== 'admin') return;
        const adminSection = document.getElementById('admin-plans');
        const list = document.getElementById('admin-list');
        if (!adminSection || !list) return;
        adminSection.hidden = false;
        list.replaceChildren();

        memberState.plans.filter(plan => ALLOWED_PLAN_IDS.has(plan._id)).forEach(plan => {
            const card = memberElement('article', '', 'membership-card');
            card.append(memberElement('h3', `${plan.audience === 'owner' ? 'Bike Owner' : 'User'} / ${plan.period}`));
            const form = document.createElement('form');
            const fields = {};
            for (const [key, title, type] of [
                ['name', 'Plan name', 'text'],
                ['price', 'Price (INR)', 'number'],
                ['rideLimit', 'Publishing allowance per term', 'number'],
                ['enabled', 'Available for purchase', 'checkbox']
            ]) {
                const label = memberElement('label', title);
                const input = document.createElement('input');
                input.type = type;
                input.name = key;
                if (type === 'checkbox') input.checked = plan[key];
                else input.value = plan[key];
                if (type === 'number') {
                    input.min = key === 'price' ? '1' : '1';
                    input.max = '100000';
                    input.step = key === 'rideLimit' ? '1' : '0.01';
                }
                input.required = type !== 'checkbox';
                fields[key] = input;
                label.append(input);
                form.append(label);
            }
            const save = memberElement('button', 'Save plan');
            save.type = 'submit';
            form.append(save);
            form.addEventListener('submit', async event => {
                event.preventDefault();
                save.disabled = true;
                try {
                    await memberApi(`subscriptions/admin/plans/${plan._id}`, 'PUT', {
                        name: fields.name.value,
                        price: Number(fields.price.value),
                        rideLimit: Number(fields.rideLimit.value),
                        discountPercent: 0,
                        enabled: fields.enabled.checked
                    });
                    memberMessage('Plan saved. Existing purchases retain their benefits.');
                    await memberLoad(false);
                } catch (error) {
                    memberMessage(error.message);
                } finally {
                    save.disabled = false;
                }
            });
            card.append(form);
            list.append(card);
        });
    }

    async function memberLoad(initial = true) {
        try {
            const [catalog, subscriptions] = await Promise.all([
                memberApi(memberUser?.role === 'admin' ? 'subscriptions/admin/plans' : 'subscriptions/plans'),
                memberUser ? memberApi('subscriptions/mine') : Promise.resolve([])
            ]);
            Object.assign(memberState, {
                plans: catalog.plans || [],
                configured: Boolean(catalog.paymentConfigured),
                paymentMode: catalog.paymentMode || (catalog.paymentConfigured ? 'live' : 'unconfigured'),
                subscriptions: Array.isArray(subscriptions) ? subscriptions : []
            });
            memberRender();
            memberAdmin();
            if (!catalog.paymentConfigured) {
                memberMessage('Checkout is disabled because Razorpay keys are not configured on this server. Configure PAYMENT_PROVIDER, RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in the backend environment, then restart or redeploy the backend.');
            } else if (initial) {
                memberMessage(catalog.paymentMode === 'test' ? 'Razorpay Test Mode is enabled. Test payments will not charge real money.' : 'Razorpay Live Mode is enabled.');
            }
        } catch (error) {
            memberMessage(error.message);
            const plansEl = document.getElementById('plans');
            if (plansEl) plansEl.replaceChildren(memberElement('p', error.message, 'membership-empty'));
        }
    }

    void memberLoad();
    setInterval(() => {
        if (!memberState.busy && memberUser) void memberLoad(false);
    }, 30000);
})();
