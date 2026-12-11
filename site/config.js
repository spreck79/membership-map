window.HOA_CONFIG = {
  // The Google sign-in key (OAuth Client ID) for this copy of the page. It is not a secret.
  // Moving the page to a new owner? Make your own key in Google Cloud and paste it here (see docs/moving-it.md).
  clientId: '718028204643-g5hgtl27lm789s0tvoajdinifje1eslm.apps.googleusercontent.com',
  // The HOA's Google Sheet, opened after sign-in. Not a secret either: only accounts the HOA shared it with can open it.
  sheetId: '1PuTYCpvzYXGd8saNdYxQEiCGHhIwUYmU-Q50cpuQXhE',
  // "Remember me" on the sign-in screen: the Web app URL of the remember-me helper (src/remember-me.gs, docs/moving-it.md).
  // Leave it blank and the checkbox is hidden: everyone signs in each visit.
  rememberMe: 'https://script.google.com/macros/s/AKfycbx0BLRgI0-M4y8cqmijHDFZQA1sptxoJg_uB5UKNmEmnd59OWMqY0EqDoZogQO6STkS8Q/exec'
};
