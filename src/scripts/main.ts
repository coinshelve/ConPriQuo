import { initChrome, initSubnav } from './chrome';
import { initEnquiry } from './enquiry';
import { initReveal } from './reveal';

// Scripting does a few small jobs, and the site works without all of them: it tidies the
// small-screen menu, starts the strip of sibling pages with the current one in view, opens the
// enquiry form as a dialog, and lets a block that opts in settle into place as it comes into
// view. Without it, the menu still opens (it is a native disclosure), every enquiry button is
// an ordinary email link, and everything is shown from the start. The home page's sale line and
// brief sentence have their own scripts.
initChrome();
initSubnav();
initEnquiry();
initReveal();
