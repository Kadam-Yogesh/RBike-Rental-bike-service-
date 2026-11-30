'use strict';
async function loadOwnerApplications() {
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    if (user?.role !== 'admin') return;
    const root = document.getElementById('owner-applications');
    const status = document.getElementById('owner-review-message');
    const request = async (path, body) => {
        const res = await fetch(`/api/mobile/admin/owner-applications${path}`, { method: body ? 'PUT' : 'GET', headers: { Authorization: `Bearer ${user.token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
        const data = await res.json(); if (!res.ok) throw Error(data.message || 'Unable to load applications.'); return data;
    };
    try {
        const applications = await request(''); root.replaceChildren();
        if (!applications.length) { root.textContent = 'All caught up. No owner applications awaiting review.'; return; }
        for (const application of applications) {
            const row = document.createElement('article'); row.className = 'owner-review-card';
            for (const [tag, value] of [['h3', application.fullname], ['p', application.email], ['p', `${application.ownerApplication?.businessName || ''} · ${application.ownerApplication?.city || ''}`], ['p', application.ownerApplication?.experience || '']]) { const node = document.createElement(tag); node.textContent = value; row.append(node); }
            for (const decision of ['approved', 'rejected']) {
                const button = document.createElement('button'); button.className = `btn-action ${decision === 'approved' ? 'btn-approve' : 'btn-reject'}`; button.textContent = decision === 'approved' ? 'Approve owner' : 'Reject application';
                button.onclick = async () => {
                    const reason = decision === 'rejected' ? prompt('Why is this application being rejected?') : '';
                    if (decision === 'rejected' && !reason?.trim()) return;
                    row.querySelectorAll('button').forEach(item => { item.disabled = true; });
                    try { await request(`/${encodeURIComponent(application._id)}`, { decision, reason }); status.textContent = `Application ${decision}.`; await loadOwnerApplications(); }
                    catch (error) { status.textContent = error.message; row.querySelectorAll('button').forEach(item => { item.disabled = false; }); }
                };
                row.append(button);
            }
            root.append(row);
        }
    } catch (error) { root.textContent = error.message; }
}
document.addEventListener('DOMContentLoaded', () => { void loadOwnerApplications(); });
