import { initChrome, initSubnav } from './chrome';
import { initEnquiry } from './enquiry';

// The site is static. Scripting only does three small jobs: it tidies the small-screen
// menu, it starts the strip of sibling pages with the current one in view, and it opens
// the enquiry form as a dialog. Without it, the menu still opens (it is a native
// disclosure) and every enquiry button is an ordinary email link.
initChrome();
initSubnav();
initEnquiry();
