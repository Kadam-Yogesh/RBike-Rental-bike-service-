'use strict';

// Compatibility loader for older page scripts. The shared system links are
// included in every HTML document; add them only if a legacy page omitted them.
if (!document.querySelector('link[data-rb-system="tokens"]')) {
    for (const href of ['css/tokens.css', 'css/base.css', 'css/components.css']) {
        if (document.querySelector(`link[href="${href}"]`)) continue;
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = href;
        document.head.appendChild(link);
    }
}
