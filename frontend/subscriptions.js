/* Membership prices and eligibility always come from the server. */
const theme = document.createElement('script'); theme.src = 'theme-loader.js'; document.head.appendChild(theme);
const memberUser = JSON.parse(localStorage.getItem('user') || 'null');
const memberState = { plans: [], subscriptions: [], configured: false, busy: false };
const memberMoney = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value);
const memberDate = value => new Date(value).toLocaleDateString('en-IN');
function memberMessage(message) { document.getElementById('message').textContent = message; }
async function memberApi(path, method = 'GET', body) {
    const response = await fetch(`/api/${path}`, { method, headers: { 'Content-Type': 'application/json', ...(memberUser?.token ? { Authorization: `Bearer ${memberUser.token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'Unable to load memberships.');
    return data;
}
function memberElement(tag, text, className) {
    const element = document.createElement(tag); element.textContent = text;
    if (className) element.className = className;
    return element;
}
function memberRender() {
    const plans = document.getElementById('plans'); plans.replaceChildren();
    memberState.plans.filter(plan => plan.enabled && plan.audience === document.getElementById('audience').value && plan.period === document.getElementById('period').value).forEach(plan => {
        const card = memberElement('article', '', 'membership-card');
        card.append(memberElement('h2', plan.name), memberElement('div', memberMoney(plan.price), 'membership-price'), memberElement('p', `One payment / ${plan.period === 'monthly' ? 'month' : 'year'}`));
        card.append(memberElement('p', plan.audience === 'rider' ? `${plan.rideLimit} rides to publish and advertise in the ride marketplace during this term.` : `${plan.discountPercent}% off new rental bookings and shared ride requests.`));
        const active = memberState.subscriptions.find(sub => sub.audience === plan.audience && sub.status === 'active');
        const pending = memberState.subscriptions.find(sub => sub.audience === plan.audience && sub.status === 'pending');
        const button = memberElement('button', active ? 'Membership active' : pending?.planId === plan._id ? 'Resume checkout' : memberUser ? 'Subscribe securely' : 'Sign in to subscribe');
        button.disabled = memberState.busy || Boolean(active) || Boolean(memberUser && !memberState.configured) || Boolean(pending && pending.planId !== plan._id);
        button.addEventListener('click', () => void memberCheckout(plan)); card.append(button); plans.append(card);
    });
    if (!plans.children.length) plans.append(memberElement('p', 'No plans available for this selection.'));
    const mine = document.getElementById('my-memberships'); mine.replaceChildren();
    memberState.subscriptions.filter(sub => sub.status === 'active').forEach(sub => {
        const card = memberElement('article', '', 'membership-card');
        card.append(memberElement('h2', sub.name), memberElement('p', `Active until ${memberDate(sub.expiresAt)}`, 'membership-status'), memberElement('p', sub.audience === 'rider' ? `${sub.ridesRemaining} of ${sub.rideLimit} publishing credits remaining` : `${sub.discountPercent}% booking discount active`)); mine.append(card);
    });
    const history = document.getElementById('history'); history.replaceChildren();
    if (memberState.subscriptions.length) history.append(memberElement('h2', 'Your membership history'));
    memberState.subscriptions.forEach(sub => history.append(memberElement('p', `${sub.name} · ${sub.status} · ${memberMoney(sub.price)}${sub.expiresAt ? ` · expires ${memberDate(sub.expiresAt)}` : ''}`, 'membership-history')));
}
async function memberCheckout(plan) {
    if (!memberUser) { location.href = 'auth.html'; return; }
    memberState.busy = true; memberRender(); memberMessage('Preparing secure checkout…');
    try {
        if (!window.Razorpay) throw new Error('Secure checkout did not load. Refresh and try again.');
        const order = await memberApi('subscriptions/checkout', 'POST', { planId: plan._id });
        const result = await new Promise((resolve, reject) => {
            const checkout = new window.Razorpay({ key: order.keyId, amount: order.amount, currency: order.currency, name: 'RBiKe', description: order.name, order_id: order.orderId, prefill: { name: memberUser.fullname, email: memberUser.email, contact: memberUser.phone }, theme: { color: '#ff5722' }, handler: resolve, modal: { ondismiss: () => reject(new Error('Checkout closed. You can resume your pending purchase.')) } });
            checkout.on('payment.failed', () => reject(new Error('Payment failed. You can retry your checkout.'))); checkout.open();
        });
        const verified = await memberApi('payments/verify', 'POST', result);
        memberMessage(verified.status === 'captured' ? 'Payment verified. Your membership is active.' : 'Payment is awaiting confirmation. Refresh shortly; benefits activate after capture.');
    } catch (error) { memberMessage(error.message); }
    finally { memberState.busy = false; await memberLoad(false); }
}
function memberAdmin() {
    if (memberUser?.role !== 'admin') return;
    document.getElementById('admin-plans').hidden = false;
    const list = document.getElementById('admin-list'); list.replaceChildren();
    memberState.plans.forEach(plan => {
        const card = memberElement('article', '', 'membership-card'); card.append(memberElement('h3', `${plan.audience} / ${plan.period}`));
        const form = document.createElement('form'); const fields = {};
        for (const [key, title, type] of [['name', 'Plan name', 'text'], ['price', 'Price (INR)', 'number'], ['rideLimit', 'Publishing allowance per term', 'number'], ['discountPercent', 'Discount (%)', 'number'], ['enabled', 'Available for purchase', 'checkbox']]) {
            const label = memberElement('label', title); const input = document.createElement('input'); input.type = type; input.name = key;
            if (type === 'checkbox') input.checked = plan[key]; else input.value = plan[key];
            if (type === 'number') { input.min = key === 'price' ? '1' : '0'; input.max = key === 'discountPercent' ? '50' : '100000'; input.step = key === 'rideLimit' ? '1' : '0.01'; }
            input.required = type !== 'checkbox'; fields[key] = input; label.append(input); form.append(label);
        }
        const save = memberElement('button', 'Save plan'); save.type = 'submit'; form.append(save);
        form.addEventListener('submit', async event => {
            event.preventDefault(); save.disabled = true;
            try { await memberApi(`subscriptions/admin/plans/${plan._id}`, 'PUT', { name: fields.name.value, price: Number(fields.price.value), rideLimit: Number(fields.rideLimit.value), discountPercent: Number(fields.discountPercent.value), enabled: fields.enabled.checked }); memberMessage('Plan saved. Existing purchases retain their benefits.'); await memberLoad(false); }
            catch (error) { memberMessage(error.message); } finally { save.disabled = false; }
        }); card.append(form); list.append(card);
    });
}
async function memberLoad(initial = true) {
    try {
        const [catalog, subscriptions] = await Promise.all([memberApi(memberUser?.role === 'admin' ? 'subscriptions/admin/plans' : 'subscriptions/plans'), memberUser ? memberApi('subscriptions/mine') : Promise.resolve([])]);
        Object.assign(memberState, { plans: catalog.plans, configured: catalog.paymentConfigured, subscriptions }); memberRender(); memberAdmin();
        if (initial && !catalog.paymentConfigured) memberMessage('Plans are ready to review. Online purchase will open when the payment gateway is configured.');
    } catch (error) { memberMessage(error.message); }
}
document.getElementById('audience').addEventListener('change', memberRender);
document.getElementById('period').addEventListener('change', memberRender);
if (memberUser) document.getElementById('sign-in').hidden = true;
void memberLoad();
setInterval(() => { if (!memberState.busy && memberUser) void memberLoad(false); }, 30000);
