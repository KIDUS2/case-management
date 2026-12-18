/**
 * English / Amharic. The page is written in English; when Amharic is chosen, a small translator swaps the
 * wording on screen. Static text is looked up in AM; text with numbers or names uses t('… {n} …', { n }).
 * Changing the language reloads the page, so there is no half-translated state.
 */
export const getLang = () => { try { return localStorage.getItem('lang') === 'am' ? 'am' : 'en' } catch { return 'en' } }
const langListeners = new Set()
export const onLang = fn => { langListeners.add(fn); return () => langListeners.delete(fn) }
/** Changes the language on the spot: nothing is reloaded, so a half-written form and the open page stay as they are. */
export const setLang = l => {
  try { localStorage.setItem('lang', l) } catch { /* private mode */ }
  try {
    document.documentElement.lang = l === 'am' ? 'am' : 'en'
    langListeners.forEach(f => f())
    setTimeout(retranslate, 30); setTimeout(retranslate, 300)
  } catch { location.reload() }
}

/* Switching language reloads the page. So that a half-written form is not lost, the typed values are kept
   for the reload and put back once the same page has drawn its fields again. */
const fields = () => [...document.querySelectorAll('input, textarea, select')].filter(e => !['file', 'password', 'hidden', 'button', 'submit'].includes(e.type))
function saveDraft() {
  try {
    const vals = fields().map(e => (e.type === 'checkbox' || e.type === 'radio' ? { c: e.checked } : { v: e.value }))
    if (vals.some(x => x.c || x.v)) sessionStorage.setItem('draft', JSON.stringify({ hash: location.hash, n: vals.length, vals }))
  } catch { /* private mode */ }
}
export function restoreDraft() {
  let d; try { d = JSON.parse(sessionStorage.getItem('draft') || 'null') } catch { d = null }
  if (!d) return
  let tries = 0
  const set = (el, v) => {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v)
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }))
  }
  const timer = setInterval(() => {
    tries++
    const f = fields()
    if (location.hash === d.hash && f.length === d.n) {
      f.forEach((el, i) => {
        const x = d.vals[i]
        if (x.c !== undefined) { if (el.checked !== x.c) el.click() }
        else if (x.v && !el.value) set(el, x.v)
      })
      clearInterval(timer); sessionStorage.removeItem('draft')
    } else if (tries > 25) { clearInterval(timer); sessionStorage.removeItem('draft') }
  }, 300)
}
export const locale = () => (getLang() === 'am' ? 'am-ET' : undefined)

const AM = {
  // navigation and general
  'Dashboard': 'ዳሽቦርድ', 'Department inbox': 'የመምሪያ ገቢ ጉዳዮች', 'Door queue': 'ቀጠሮዎች', 'Register case': 'ጉዳይ መዝግብ',
  'All cases': 'ሁሉም ጉዳዮች', 'Notifications': 'ማሳወቂያዎች', 'Churches': 'አብያተ ክርስቲያናት', 'Departments': 'መምሪያዎች',
  'Users': 'ተጠቃሚዎች', 'My account': 'የእኔ መለያ', 'Log out': 'ውጣ', 'Cases': 'ጉዳዮች', 'Add a title': 'ማዕረግ ጨምር', 'Title in Amharic': 'ማዕረግ በአማርኛ', 'Title in English': 'ማዕረግ በእንግሊዝኛ', 'Save title': 'ማዕረጉን አስቀምጥ', 'Please type the title.': 'እባክዎ ማዕረጉን ይጻፉ።', 'Morning': 'ጧት', 'Afternoon': 'ከሰዓት', 'Morning spots': 'የጧት ቦታዎች', 'Afternoon spots': 'የከሰዓት ቦታዎች', 'no limit': 'ገደብ የለም', 'Morning spots (empty = no limit)': 'የጧት ቦታዎች (ባዶ = ገደብ የለም)', 'Afternoon spots (empty = no limit)': 'የከሰዓት ቦታዎች (ባዶ = ገደብ የለም)', 'Spots: morning {a}, afternoon {b}': 'ቦታዎች፦ ጧት {a}፣ ከሰዓት {b}', 'Logo': 'አርማ', 'Shown on the sign-in page, the home page and the left menu. Use a square PNG, JPG or WebP picture.': 'በመግቢያ ገጹ፣ በመነሻ ገጹና በግራ ምናሌው ላይ ይታያል። ካሬ PNG፣ JPG ወይም WebP ምስል ይጠቀሙ።', 'Choose a new logo': 'አዲስ አርማ ምረጥ', 'Use the original logo': 'ዋናውን አርማ ተጠቀም', 'Logo changed. It shows everywhere now.': 'አርማው ተቀይሯል። አሁን በሁሉም ቦታ ይታያል።', 'The original logo is back.': 'ዋናው አርማ ተመልሷል።', 'Please choose a picture file': 'እባክዎ የምስል ፋይል ይምረጡ', 'General': 'አጠቃላይ', 'Logo of the app': 'የመተግበሪያው አርማ', 'Spots per day and open days': 'በቀን ያሉ ቦታዎችና ክፍት ቀናት', 'Messages': 'መልእክቶች', 'Email, text messages and case checking': 'ኢሜይል፣ የጽሑፍ መልእክት እና ጉዳይ መመልከት', 'Cases and issues': 'ጉዳዮችና ጥያቄዎች', 'Types of issue, time per type, titles, work status': 'የጉዳይ ዓይነቶች፣ የጊዜ መጠን፣ ማዕረጎች፣ የሥራ ሁኔታ', 'Where churches are grouped': 'አብያተ ክርስቲያናት የሚመደቡበት', 'Kinds of request a church can make': 'ቤተ ክርስቲያን የምታቀርባቸው የጥያቄ ዓይነቶች', 'Backup': 'ምትኬ', 'Download a copy of all data': 'የሁሉንም መረጃ ቅጂ አውርድ', 'Choose a topic on the left. Changes here appear in every form, list and report.': 'በግራ በኩል ርዕስ ይምረጡ። እዚህ የሚደረጉ ለውጦች በሁሉም ቅጽ፣ ዝርዝርና ሪፖርት ላይ ይታያሉ።', 'Settings topics': 'የቅንብር ርዕሶች', 'Appointment days and spots': 'የቀጠሮ ቀናትና ቦታዎች', 'Messages to customers': 'ለደንበኞች የሚላኩ መልእክቶች', 'Each issue goes to the right main office of the diocese, with a return date. The office sees it in its own inbox.': 'እያንዳንዱ ጉዳይ ከመመለሻ ቀን ጋር ወደ ትክክለኛው የሀገረ ስብከቱ ዋና ክፍል ይላካል። ክፍሉ በራሱ የገቢ መልእክት ሳጥን ያየዋል።', 'Register': 'መዝግብ', 'The desk records who came and what happened. A short case code is created.': 'ጠረጴዛው ማን እንደመጣና ምን እንደተፈጠረ ይመዘግባል። አጭር የጉዳይ ኮድ ይፈጠራል።', 'Send to an office': 'ወደ ክፍል ላክ', 'The issue goes to the right main office with a return date.': 'ጉዳዩ ከመመለሻ ቀን ጋር ወደ ትክክለኛው ዋና ክፍል ይሄዳል።', 'Appointment': 'ቀጠሮ', 'The person gets a day and a spot, and a message in their own language.': 'ሰውየው ቀንና ቦታ እንዲሁም በራሱ ቋንቋ መልእክት ያገኛል።', 'The office resolves the issue, or sends it on to the next level.': 'ክፍሉ ጉዳዩን ይፈታል፣ ወይም ወደሚቀጥለው ደረጃ ይልካል።', 'Everyone is told': 'ሁሉም ይነገራቸዋል', 'The person can check the case any time with the case number.': 'ሰውየው በጉዳይ ቁጥሩ በማንኛውም ጊዜ ጉዳዩን መመልከት ይችላል።', 'main offices of the diocese': 'የሀገረ ስብከቱ ዋና ክፍሎች', 'languages: አማርኛ and English': 'ቋንቋዎች፦ አማርኛ እና እንግሊዝኛ', 'short code for every case': 'ለእያንዳንዱ ጉዳይ አጭር ኮድ', 'How a case moves': 'ጉዳይ እንዴት ይንቀሳቀሳል', 'Questions people ask': 'ሰዎች የሚጠይቋቸው ጥያቄዎች', 'How do I check my case?': 'ጉዳዬን እንዴት ልመልከት?', 'Choose “Check my case”, type the case number from your message and the email or phone you gave. We send you a one-time code.': '“ጉዳዬን ልመልከት” ይምረጡ፣ በመልእክትዎ ያለውን የጉዳይ ቁጥርና የሰጡትን ኢሜይል ወይም ስልክ ይጻፉ። የአንድ ጊዜ ኮድ እንልክልዎታለን።', 'Who can see a case?': 'ጉዳይን ማን ማየት ይችላል?', 'Only the people who registered it, the offices it was sent to, and anyone the administrator adds.': 'የመዘገቡት ሰዎች፣ የተላከላቸው ክፍሎችና አስተዳዳሪው የጨመራቸው ሰዎች ብቻ።', 'Which languages are used?': 'የትኞቹ ቋንቋዎች ይጠቀማሉ?', 'Amharic and English. Messages to a person go in the language they chose.': 'አማርኛና እንግሊዝኛ። ለሰው የሚላኩ መልእክቶች በመረጠው ቋንቋ ይሄዳሉ።', 'What if I forget to sign out?': 'መውጣት ብረሳስ?', 'The app signs you out after 30 minutes without activity.': 'መተግበሪያው ከ30 ደቂቃ እንቅስቃሴ-አልባነት በኋላ ያስወጣዎታል።', 'Example case': 'የምሳሌ ጉዳይ', 'Platform': 'መድረክ', 'About': 'ስለ መድረኩ', 'Sent to an office': 'ወደ ክፍል ተልኳል', 'Decision': 'ውሳኔ', 'Are you a church member or customer?': 'የቤተ ክርስቲያን አባል ወይም ደንበኛ ነዎት?', 'Choose your own password': 'የራስዎን የይለፍ ቃል ይምረጡ', 'Hello {n}. The password you were given is only for the first sign-in. Choose one that only you know.': 'ሰላም {n}። የተሰጥዎት የይለፍ ቃል ለመጀመሪያው መግቢያ ብቻ ነው። እርስዎ ብቻ የሚያውቁትን ይምረጡ።', 'Password you were given': 'የተሰጥዎት የይለፍ ቃል', 'Save my password': 'የይለፍ ቃሌን አስቀምጥ', 'All statuses': 'ሁሉም ደረጃዎች', 'System name': 'የሥርዓቱ ስም', 'System name (English)': 'የሥርዓቱ ስም (እንግሊዝኛ)', 'System name (Amharic)': 'የሥርዓቱ ስም (አማርኛ)', 'Organisation (English)': 'ድርጅት (እንግሊዝኛ)', 'Organisation (Amharic)': 'ድርጅት (አማርኛ)', 'Name saved. It shows everywhere now.': 'ስሙ ተቀምጧል። አሁን በሁሉም ቦታ ይታያል።', 'Shown on the sign-in page, the home page, the left menu and the browser tab. Leave a box empty to use the original name.': 'በመግቢያ ገጹ፣ በመነሻ ገጹ፣ በግራ ምናሌው እና በአሳሽ ትር ላይ ይታያል። የመጀመሪያውን ስም ለመጠቀም ሳጥኑን ባዶ ይተዉት።', 'Save name': 'ስሙን አስቀምጥ', 'Name and logo of the app': 'የሥርዓቱ ስም እና አርማ', 'Work status': 'የሥራ ሁኔታ', 'No title': 'ማዕረግ የለም', 'At the sub-city': 'በክፍለ ከተማ ያለ', 'Handled in the sub-city': 'በክፍለ ከተማ እየተስተናገደ ነው', 'Send this case to the diocese?': 'ይህ ጉዳይ ወደ ሀገረ ስብከት ይላክ?', 'Issues still waiting with your departments come back to the desk. The diocese will review the case.': 'በመምሪያዎችዎ ዘንድ የቆዩ ጉዳዮች ወደ ጠረጴዛው ይመለሳሉ። ሀገረ ስብከቱ ጉዳዩን ይገመግማል።', 'Send each issue to one of your departments. When the case needs the diocese, send it up.': 'እያንዳንዱን ጉዳይ ከመምሪያዎችዎ ለአንዱ ይላኩ። ጉዳዩ ሀገረ ስብከትን ሲፈልግ ወደ ላይ ይላኩት።', 'The sub-city is handling this case. It reaches the diocese when the sub-city sends it.': 'ክፍለ ከተማው ይህን ጉዳይ እያስተናገደ ነው። ክፍለ ከተማው ሲልከው ወደ ሀገረ ስብከት ይደርሳል።', 'It stays in your sub-city. Send it to a department, or to the diocese when it needs it.': 'በክፍለ ከተማዎ ውስጥ ይቆያል። ወደ መምሪያ ይላኩት፤ ሀገረ ስብከት ሲያስፈልገው ወደዚያ ይላኩት።', 'Belongs to': 'የሚመለከተው', 'The diocese (main office)': 'ሀገረ ስብከት (ዋና መሥሪያ ቤት)', 'Accounts for the people who work in your sub-city departments. They see only the issues sent to their department.': 'በክፍለ ከተማዎ መምሪያዎች ለሚሠሩ ሰዎች የሚከፈቱ መለያዎች። የሚያዩት ወደ መምሪያቸው የተላኩ ጉዳዮችን ብቻ ነው።', 'Add a department first (My departments).': 'መጀመሪያ መምሪያ ያክሉ (የእኔ መምሪያዎች)።', 'Account added. They choose their own password at first sign-in.': 'መለያው ተጨምሯል። በመጀመሪያ ሲገቡ የራሳቸውን የይለፍ ቃል ይመርጣሉ።', 'Add account': 'መለያ ጨምር', 'No staff accounts yet.': 'እስካሁን የሠራተኛ መለያ የለም።', 'deactivated': 'ታግዷል', 'My departments': 'የእኔ መምሪያዎች', 'Who is asking?': 'ማን ጠየቀ?', 'A church': 'አንድ ቤተ ክርስቲያን', 'Another diocese': 'ሌላ ሀገረ ስብከት', 'An organisation': 'አንድ ድርጅት', 'A person': 'አንድ ሰው', 'Money': 'ገንዘብ', 'Goods (in kind)': 'ዓይነት (ዕቃ)', 'Money and goods': 'ገንዘብና ዕቃ', 'Form of help': 'የእርዳታ ዓይነት', 'Goods needed and how many': 'የሚያስፈልጉ ዕቃዎችና ብዛታቸው', 'For example: 50 sacks of flour, 20 blankets': 'ለምሳሌ፦ 50 ጆንያ ዱቄት፣ 20 ብርድ ልብስ', 'What is needed, and why?': 'ምን ያስፈልጋል? ለምንስ?', 'Add the request letter or other documents (PDF, image, Word, Excel)': 'የጥያቄውን ደብዳቤ ወይም ሌሎች ሰነዶችን ያክሉ (PDF፣ ምስል፣ Word፣ Excel)', 'Name of the diocese': 'የሀገረ ስብከቱ ስም', 'Name of the organisation': 'የድርጅቱ ስም', 'Please write the name of who is asking.': 'እባክዎ የጠያቂውን ስም ይጻፉ።', 'Please list the goods that are needed and how many.': 'እባክዎ የሚያስፈልጉትን ዕቃዎችና ብዛታቸውን ይዘርዝሩ።', 'The request was recorded, but these files were not saved: {f}': 'ጥያቄው ተመዝግቧል፣ ነገር ግን እነዚህ ፋይሎች አልተቀመጡም፦ {f}', 'Goods': 'ዕቃ', 'Documents needed': 'የሚያስፈልጉ ሰነዶች', 'Write each document the person must bring. When they bring it, add the file under Documents and mark it received.': 'ሰውየው ማምጣት ያለበትን እያንዳንዱን ሰነድ ይጻፉ። ሲያመጡ ፋይሉን በሰነዶች ውስጥ ያክሉና እንደደረሰ ምልክት ያድርጉ።', 'Asked': 'ተጠይቋል', 'Mark received': 'ደርሷል ብለው ምልክት ያድርጉ', 'For example: copy of the ID card': 'ለምሳሌ፦ የመታወቂያ ካርድ ኮፒ', 'Ask for it': 'ጠይቅ', 'Some cases': 'የተመረጡ ጉዳዮች', 'Everyone': 'ሁሉም', 'Everyone whose case is not resolved yet.': 'ጉዳያቸው ገና ያልተፈታ ሁሉም ሰው።', 'Case numbers': 'የጉዳይ ቁጥሮች', 'Separate the numbers with a comma or a space.': 'ቁጥሮችን በነጠላ ሰረዝ ወይም በባዶ ቦታ ይለዩ።', 'No case matches. Nobody has an appointment on this day. Choose another day, or send to some cases or everyone.': 'ምንም ጉዳይ አልተገኘም። በዚህ ቀን ቀጠሮ ያለው ሰው የለም። ሌላ ቀን ይምረጡ፣ ወይም ለተመረጡ ጉዳዮች ወይም ለሁሉም ይላኩ።', 'Saved templates': 'የተቀመጡ ቅጦች', 'No saved templates yet. Write a message above and press “Save as template”.': 'ገና የተቀመጠ ቅጥ የለም። ከላይ መልእክት ጽፈው «እንደ ቅጥ አስቀምጥ» ይጫኑ።', 'Use': 'ተጠቀም', 'Transfers': 'ዝውውሮች',
  'Move people between churches': 'ሠራተኞችን ከአንድ ቤተ ክርስቲያን ወደ ሌላ ማዛወር',
  'To move this person to another church, ask for a transfer in HR > Transfers.': 'ይህን ሰው ወደ ሌላ ቤተ ክርስቲያን ለማዛወር በሰው ሀብት > ዝውውሮች ውስጥ ዝውውር ይጠይቁ።',
  'Approved and moved': 'ጸድቋል፣ ተዛውሯል',
  'Refused': 'ውድቅ ተደርጓል',
  'Withdrawn': 'ተነስቷል',
  'Employees in each church': 'በእያንዳንዱ ቤተ ክርስቲያን ያሉ ሠራተኞች',
  '{n} employees in {c} churches': 'በ{c} ቤተ ክርስቲያናት {n} ሠራተኞች',
  'Search a church or sub-city…': 'ቤተ ክርስቲያን ወይም ክፍለ ከተማ ፈልግ…',
  'No church matches.': 'ምንም ቤተ ክርስቲያን አልተገኘም።',
  'New transfer': 'አዲስ ዝውውር',
  'Choose one person or many, and the church they move to. The move happens only after an approver says yes.': 'አንድ ወይም ብዙ ሰዎችን እና የሚዛወሩበትን ቤተ ክርስቲያን ይምረጡ። ዝውውሩ የሚፈጸመው አጽዳቂው ከፈቀደ በኋላ ብቻ ነው።',
  'Moving from': 'የሚዛወሩት ከ',
  'Moving to': 'የሚዛወሩት ወደ',
  'Any church': 'ማንኛውም ቤተ ክርስቲያን',
  'Choose the church': 'ቤተ ክርስቲያኑን ይምረጡ',
  'New position (if it changes)': 'አዲስ ኃላፊነት (ከተለወጠ)',
  'Starts on': 'የሚጀምርበት ቀን',
  'Reason': 'ምክንያት',
  'Why is this person moving?': 'ይህ ሰው ለምን ይዛወራል?',
  'Search by name or ID…': 'በስም ወይም በመታወቂያ ፈልግ…',
  'Clear all': 'ሁሉንም አጽዳ',
  'Select all shown': 'የሚታዩትን ሁሉ ምረጥ',
  'Nobody found.': 'ማንም አልተገኘም።',
  '{n} selected': '{n} ተመርጠዋል',
  'Nobody selected yet.': 'እስካሁን ማንም አልተመረጠም።',
  'Ask for approval': 'ፈቃድ ጠይቅ',
  'No transfer requests here.': 'እዚህ ምንም የዝውውር ጥያቄ የለም።',
  '{n} employees': '{n} ሠራተኞች',
  'Asked by {u} on {d}': 'በ{u} የተጠየቀው {d}',
  'Decided by {u} on {d}': 'በ{u} የተወሰነው {d}',
  'Withdraw': 'አንሳ',
  'You asked for this yourself, so another approver has to decide it.': 'ይህንን እርስዎ ራስዎ ጠይቀዋል፣ ስለዚህ ሌላ አጽዳቂ መወሰን አለበት።',
  'Note (needed when you refuse)': 'ማስታወሻ (ውድቅ ሲያደርጉ ያስፈልጋል)',
  'Approve and move': 'አጽድቅና አዛውር',
  'Refuse': 'ውድቅ አድርግ',
  'Who approves transfers': 'ዝውውሮችን ማን ያጸድቃል',
  'The administrator can always decide. Add other roles if you want them to approve too.': 'አስተዳዳሪው ሁልጊዜ መወሰን ይችላል። ሌሎች እንዲያጸድቁ ከፈለጉ ሚናቸውን ያክሉ።',
  'Allow an approver to decide a transfer they asked for themselves': 'አጽዳቂ ራሱ የጠየቀውን ዝውውር እንዲወስን ፍቀድ',
  'Saved.': 'ተቀምጧል።',
  'Requests': 'ጥያቄዎች',
  'Employees per church': 'በቤተ ክርስቲያን የሠራተኞች ብዛት',
  'Approval rules': 'የፈቃድ ደንቦች',
  'Asked for a transfer': 'ዝውውር ጠየቀ', 'Approved a transfer': 'ዝውውር አጸደቀ', 'Refused a transfer': 'ዝውውር ውድቅ አደረገ', 'Employee moved': 'ሠራተኛ ተዛወረ', 'Withdrew a transfer': 'ዝውውር አነሳ', 'Changed who approves transfers': 'ዝውውር የሚያጸድቀውን ለወጠ', 'The log is intact. {n} lines checked, none changed or removed.': 'መዝገቡ ሳይነካ ቀርቷል። {n} መስመሮች ተፈትሸዋል፣ አንዳቸውም አልተለወጡም ወይም አልተወገዱም።', 'Warning: this log was tampered with.': 'ማስጠንቀቂያ፡ ይህ መዝገብ ተሻሽሏል።', 'Line {id}: {why}. Tell the administrator and check the database.': 'መስመር {id}፦ {why}። አስተዳዳሪውን ያሳውቁ፣ ዳታቤዙንም ይፈትሹ።', 'This line has no seal': 'ይህ መስመር ማኅተም የለውም', 'A line before this one was removed or changed': 'ከዚህ በፊት ያለ መስመር ተወግዷል ወይም ተለውጧል', 'This line was changed after it was written': 'ይህ መስመር ከተጻፈ በኋላ ተለውጧል', 
  'Churches with no employee': 'ሠራተኛ የሌላቸው ቤተ ክርስቲያናት', 'Transfers waiting': 'የሚጠባበቁ ዝውውሮች', 
  'Move to another church': 'ወደ ሌላ ቤተ ክርስቲያን ማዛወር', 'Leaves the service': 'አገልግሎት ይለቃል', 'Left the service': 'አገልግሎት የለቀቀ', 'Serving': 'በአገልግሎት ላይ', 'Choose who leaves and why. You can name who takes over the place. It happens only after an approver says yes.': 'የሚለቀውን እና ምክንያቱን ይምረጡ። ቦታውን ማን እንደሚረከብ መጥቀስ ይችላሉ። የሚፈጸመው አጽዳቂው ከፈቀደ በኋላ ብቻ ነው።', 'Why they leave': 'የሚለቅበት ምክንያት', 'Who takes over the place (optional)': 'ቦታውን የሚረከብ (አማራጭ)', 'Nobody yet': 'እስካሁን ማንም የለም', 'Select one person first': 'መጀመሪያ አንድ ሰው ይምረጡ', 'Choose': 'ይምረጡ', 'Explain what happened': 'የሆነውን ያብራሩ', 'Resigned': 'ሥራ የለቀቀ', 'Dismissed': 'የተሰናበተ', 'Passed away': 'በሞት የተለየ', 'Removed from the management': 'ከአመራር የተነሳ', 'Other reason': 'ሌላ ምክንያት', 'leaves the service': 'አገልግሎት ይለቃል', 'replaced by {n}': 'በ{n} ተተክቷል', 'employees in all of Addis Ababa': 'በመላው አዲስ አበባ ያሉ ሠራተኞች', 'No sub-city': 'ክፍለ ከተማ የሌለው', '{c} churches': '{c} ቤተ ክርስቲያናት', '{n} employees in the churches shown': 'በሚታዩት ቤተ ክርስቲያናት {n} ሠራተኞች', 'Age from': 'ዕድሜ ከ', 'to': 'እስከ', 'Age': 'ዕድሜ', 'Clear filters': 'ማጣሪያዎችን አጽዳ', 'Authenticated letters': 'የተረጋገጡ ደብዳቤዎች', 'Issue a letter': 'ደብዳቤ ስጥ', 'Each letter carries a code. Later, anyone can enter the code on the public page to check it is real and still valid.': 'እያንዳንዱ ደብዳቤ ኮድ አለው። በኋላ ማንም ሰው ኮዱን በይፋዊው ገጽ ላይ አስገብቶ ትክክለኛና አሁንም ጸንቶ መኖሩን ማረጋገጥ ይችላል።', 'Addressed to (optional)': 'የሚላክለት (አማራጭ)', 'For example: the bank, an employer, a court': 'ለምሳሌ፦ ባንክ፣ አሠሪ፣ ፍርድ ቤት', 'Letter text': 'የደብዳቤው ጽሑፍ', 'Valid until (optional)': 'የሚያገለግልበት እስከ (አማራጭ)', 'Issue and print': 'ስጥና አትም', 'No letters issued yet.': 'እስካሁን ምንም ደብዳቤ አልተሰጠም።', 'Valid': 'ጸንቷል', 'until': 'እስከ', 'checked {n} times': '{n} ጊዜ ተፈትሿል', 'Print': 'አትም', 'Why is this letter withdrawn?': 'ይህ ደብዳቤ ለምን ተነሳ?', 'Employment confirmation': 'የሥራ ማረጋገጫ', 'Service record': 'የአገልግሎት መዝገብ', 'Good standing': 'መልካም ሥነ ምግባር', 'Verified details (replaces wrong information)': 'የተረጋገጡ ዝርዝሮች (የተሳሳተ መረጃን የሚተካ)', 'Check a letter': 'ደብዳቤ አረጋግጥ', 'Enter the code printed at the bottom of the letter.': 'በደብዳቤው ግርጌ የታተመውን ኮድ ያስገቡ።', 'This letter is genuine and still valid.': 'ይህ ደብዳቤ እውነተኛ ነው፣ አሁንም ጸንቷል።', 'This letter is genuine, but its validity has ended.': 'ይህ ደብዳቤ እውነተኛ ነው፣ ግን የሚያገለግልበት ጊዜ አልፏል።', 'This letter was withdrawn by the diocese. Do not accept it.': 'ይህ ደብዳቤ በሀገረ ስብከቱ ተነስቷል። አይቀበሉት።', 'No letter has this code. It may be forged or mistyped.': 'ይህ ኮድ ያለው ደብዳቤ የለም። የተጭበረበረ ወይም በስህተት የተጻፈ ሊሆን ይችላል።', 'Church when issued': 'ሲሰጥ የነበረው ቤተ ክርስቲያን', 'Issued': 'የተሰጠበት', 'Serves today at': 'ዛሬ የሚያገለግልበት', 'This person has left the service since the letter was issued.': 'ደብዳቤው ከተሰጠ በኋላ ይህ ሰው አገልግሎት ለቋል።', 'This person now serves at a different church than the letter says.': 'ይህ ሰው አሁን ደብዳቤው ከሚለው የተለየ ቤተ ክርስቲያን ያገለግላል።', 
  'Asked for someone to leave the service': 'አንድ ሰው አገልግሎት እንዲለቅ ጠየቀ', 'Employee left the service': 'ሠራተኛ አገልግሎት ለቀቀ', 'Issued a letter': 'ደብዳቤ ሰጠ', 'Withdrew a letter': 'ደብዳቤ አነሳ', 'Letter checked by the public': 'ደብዳቤ በሕዝብ ተረጋገጠ', 'Wrong letter code checked': 'የተሳሳተ የደብዳቤ ኮድ ተፈተሸ', 
  'Open places': 'ክፍት ቦታዎች', 'Empty positions': 'ባዶ ኃላፊነቶች', 'Position, for example Priest': 'ኃላፊነት፣ ለምሳሌ ካህን', 'Seats': 'ቦታዎች', 'Add a position': 'ኃላፊነት ጨምር', 'Positions every church needs': 'እያንዳንዱ ቤተ ክርስቲያን የሚፈልጋቸው ኃላፊነቶች', 'Changes for {c}': 'ለ{c} ለውጦች', 'How many people each position needs in a church. This applies to every church unless a church has its own change.': 'በአንድ ቤተ ክርስቲያን እያንዳንዱ ኃላፊነት ስንት ሰው ያስፈልገዋል። ቤተ ክርስቲያኑ የራሱ ለውጥ ከሌለው ለሁሉም ይሠራል።', 'Only what is different here. Use 0 when this church does not need that position.': 'እዚህ የተለየውን ብቻ። ይህ ቤተ ክርስቲያን ያንን ኃላፊነት የማይፈልግ ከሆነ 0 ይጠቀሙ።', 'No positions are set up yet. Set what each church needs first.': 'እስካሁን ምንም ኃላፊነት አልተዘጋጀም። መጀመሪያ እያንዳንዱ ቤተ ክርስቲያን የሚፈልገውን ያዘጋጁ።', 'Places that are still empty, by church, sub-city and the whole diocese.': 'አሁንም ባዶ የሆኑ ቦታዎች፣ በቤተ ክርስቲያን፣ በክፍለ ከተማ እና በመላው ሀገረ ስብከት።', 'Set what churches need': 'ቤተ ክርስቲያናት የሚፈልጉትን አዘጋጅ', 'open places in the whole diocese, out of {n}': 'በመላው ሀገረ ስብከት ክፍት ቦታዎች፣ ከ{n} ውስጥ', '{c} churches with open places': 'ክፍት ቦታ ያላቸው {c} ቤተ ክርስቲያናት', 'Search a church…': 'ቤተ ክርስቲያን ፈልግ…', 'Any position': 'ማንኛውም ኃላፊነት', 'Only churches with open places': 'ክፍት ቦታ ያላቸው ቤተ ክርስቲያናት ብቻ', 'Nothing to show.': 'የሚታይ ነገር የለም።', 'No positions set for this church': 'ለዚህ ቤተ ክርስቲያን ምንም ኃላፊነት አልተዘጋጀም', '{n} open': '{n} ክፍት', 'Change': 'ለውጥ', 
  'Case title / type': 'የጉዳዩ ርዕስ / ዓይነት', 'What is this visit about? Choose from the list. The administrator keeps the list in Settings.': 'ይህ ጉዳይ ስለምን ነው? ከዝርዝሩ ይምረጡ። ዝርዝሩን አስተዳዳሪው በቅንብሮች ውስጥ ይይዛል።', 'Choose the case title / type': 'የጉዳዩን ርዕስ / ዓይነት ይምረጡ', 'Please choose the case title / type.': 'እባክዎ የጉዳዩን ርዕስ / ዓይነት ይምረጡ።', 'The first choice when registering a case: what the visit is about. Add your own, rename, switch one off or delete one that was never used.': 'ጉዳይ ሲመዘገብ የመጀመሪያው ምርጫ፦ ጉዳዩ ስለምን እንደሆነ። የራስዎን ይጨምሩ፣ ስም ይቀይሩ፣ ያጥፉ፣ ወይም ጥቅም ላይ ያልዋለውን ይሰርዙ።', 
  'Promotion': 'የሥራ ዕድገት', 'Transfer letter': 'የዝውውር ደብዳቤ', 'Promotion letter': 'የሥራ ዕድገት ደብዳቤ', 'Letter on leaving the service': 'አገልግሎት መልቀቅን የሚያረጋግጥ ደብዳቤ', 'Choose who is promoted and the new position. It happens only after an approver says yes, and the system then makes the authenticated letter.': 'ዕድገት የሚያገኘውን ሰውና አዲሱን ኃላፊነት ይምረጡ። የሚፈጸመው ተቆጣጣሪው ከፈቀደ በኋላ ብቻ ነው፤ ከዚያም ሥርዓቱ ራሱ የተረጋገጠ ደብዳቤ ያዘጋጃል።', 'New position': 'አዲስ ኃላፊነት', 'Why is this person promoted?': 'ይህ ሰው ዕድገት የሚያገኘው ለምንድን ነው?', 'promoted to {p}': 'ወደ {p} ያድጋል', 'Print letter': 'ደብዳቤውን አትም', 'Given': 'ተሰጥቷል', 'Mark as given': 'ተሰጥቷል ብለው ይመዝግቡ', 'Not given yet': 'ገና አልተሰጠም', 'Who received the letter?': 'ደብዳቤውን ማን ተቀበለ?', 'Letters to give': 'ለሰውየው የሚሰጡ ደብዳቤዎች', 'Every approved transfer, promotion or leaving makes a letter. The person must receive it. Mark it as given when they have it.': 'የተፈቀደ ዝውውር፣ ዕድገት ወይም መልቀቅ ሁሉ ደብዳቤ ያስገኛል። ሰውየው ደብዳቤውን መቀበል አለበት። ሲቀበሉ "ተሰጥቷል" ብለው ይመዝግቡ።', 'Every letter has been given.': 'ሁሉም ደብዳቤዎች ተሰጥተዋል።', 'Given to {w} on {d}': 'ለ{w} ተሰጥቷል · {d}', 'Not given to the person yet': 'ለሰውየው ገና አልተሰጠም', 
  'Close the check': 'ምርመራውን ዝጋ', 'Check details and approve': 'ዝርዝሩን ፈትሸህ አጽድቅ', 'Before you approve': 'ከማጽደቅዎ በፊት', 'Read the details above and open every attached document. Approval stays locked until you have.': 'ከላይ ያለውን ዝርዝር ያንብቡ፤ የተያያዙትን ሰነዶች ሁሉ ይክፈቱ። እስከዚያ ድረስ ማጽደቅ ተቆልፎ ይቆያል።', 'No documents are attached to this request.': 'በዚህ ጥያቄ ላይ የተያያዘ ሰነድ የለም።', '{n} document(s) not opened yet.': '{n} ሰነድ(ዶች) ገና አልተከፈቱም።', 'I have read the details of this request and checked its documents.': 'የዚህን ጥያቄ ዝርዝር አንብቤ ሰነዶቹን ተመልክቻለሁ።', 
  'Church income': 'የአጥቢያ ገቢ', 'Church income and contributions': 'የአጥቢያ ገቢና መዋጮ', 'Each church records what it earns. {p}% of it goes to the diocese {r}.': 'እያንዳንዱ አጥቢያ የሚያገኘውን ገቢ ይመዘግባል። ከዚያ {p}% ለሀገረ ስብከቱ ይላካል፣ {r}።', 'through the sub-city': 'በክፍለ ከተማ በኩል', 'directly': 'በቀጥታ', 'One month': 'አንድ ወር', 'Whole year': 'ሙሉ ዓመት', 'Income recorded': 'የተመዘገበ ገቢ', 'Share due ({p}%)': 'መላክ ያለበት ድርሻ ({p}%)', 'Share sent': 'የተላከ ድርሻ', 'Still to send': 'ገና የሚላክ', 'Received by the diocese': 'ሀገረ ስብከቱ የተቀበለው', 'Share due': 'መላክ ያለበት ድርሻ', 'Balance': 'ቀሪ', 'Income': 'ገቢ', 'Record income': 'ገቢ መዝግብ', 'Record the share sent to the sub-city': 'ለክፍለ ከተማ የተላከውን ድርሻ መዝግብ', 'Record the share sent to the diocese': 'ለሀገረ ስብከቱ የተላከውን ድርሻ መዝግብ', 'Amount (Birr)': 'መጠን (ብር)', 'Where it came from (optional)': 'ከየት እንደመጣ (አማራጭ)', 'Receipt or bank reference (optional)': 'የደረሰኝ ወይም የባንክ ቁጥር (አማራጭ)', 'Note (optional)': 'ማስታወሻ (አማራጭ)', 'Nothing recorded for this period.': 'በዚህ ጊዜ የተመዘገበ ነገር የለም።', 'sub-city': 'ክፍለ ከተማ', 'diocese': 'ሀገረ ስብከት', 'confirmed by {u}': '{u} አረጋግጧል', 'We received it': 'ደርሶናል', 'Confirm it arrived': 'መድረሱን አረጋግጥ', 'Church income and the share for the diocese': 'የአጥቢያ ገቢና ለሀገረ ስብከቱ የሚላክ ድርሻ', 'Optional. When it is on, churches record what they earn and the share below is worked out for each church. Leave it off until you need it; nothing else changes.': 'አማራጭ ነው። ሲበራ አጥቢያዎች ገቢያቸውን ይመዘግባሉ፤ ከታች ያለው ድርሻም ለእያንዳንዱ አጥቢያ ይሰላል። እስኪፈልጉት ድረስ ጠፍቶ ይቆይ፤ ሌላ ምንም አይለወጥም።', 'Switch this feature on': 'ይህን አገልግሎት አብራ', 'Share of income sent to the diocese (%)': 'ለሀገረ ስብከቱ የሚላክ የገቢ ድርሻ (%)', 'Where the share is paid': 'ድርሻው የሚከፈለው የት ነው', 'Directly to the diocese': 'በቀጥታ ለሀገረ ስብከቱ', 'Through the sub-city': 'በክፍለ ከተማ በኩል', 'Saved. Reload the page to see the menu change.': 'ተቀምጧል። የምናሌው ለውጥ እንዲታይ ገጹን ዳግም ይጫኑ።', 'Optional: the share churches send up': 'አማራጭ፦ አጥቢያዎች የሚልኩት ድርሻ', 
  'Check that email works': 'ኢሜይል እንደሚሠራ ፈትሽ', 'Sends one test email and shows the exact reason if it fails.': 'አንድ የሙከራ ኢሜይል ይልካል፤ ካልተላከ ትክክለኛውን ምክንያት ያሳያል።', 'Send a test email': 'የሙከራ ኢሜይል ላክ', 
  'Who is asking': 'ጠያቂው ማን ነው', 'Kind of help': 'የእርዳታ ዓይነት', 'Code, name, phone or words in the request': 'ኮድ፣ ስም፣ ስልክ ወይም በጥያቄው ውስጥ ያሉ ቃላት', '{n} request(s) shown': '{n} ጥያቄ(ዎች) ይታያሉ', '{n} document(s)': '{n} ሰነድ(ዶች)', 'Hide details': 'ዝርዝሩን ደብቅ', 'Show details': 'ዝርዝሩን አሳይ', 'Details checked': 'ዝርዝሩ ተመርምሯል', 
  '4. When should it go out?': '4. መቼ ይላክ?', 'Send on a later day': 'በኋላ ቀን ላክ', 'Time': 'ሰዓት', 'Write it now, and the system sends it by itself at that time. For “Everyone”, the people are counted at the moment it is sent.': 'አሁን ይጻፉት፤ ሥርዓቱ በተወሰነው ሰዓት ራሱ ይልከዋል። "ሁሉም" ከተመረጠ፣ ሰዎቹ የሚቆጠሩት በሚላክበት ጊዜ ነው።', 'Save for later': 'ለኋላ አስቀምጥ', 'Send it later': 'በኋላ ላክ', 'Choose the day it should be sent.': 'የሚላክበትን ቀን ይምረጡ።', 'This message will be sent on {d} at {h}. You can cancel it before then.': 'ይህ መልእክት በ{d} ሰዓት {h} ላይ ይላካል። ከዚያ በፊት መሰረዝ ይችላሉ።', 'Saved. It will be sent on {d} at {h}.': 'ተቀምጧል። በ{d} ሰዓት {h} ላይ ይላካል።', 'Waiting to be sent': 'ለመላክ የሚጠብቁ', 'Cancelled': 'ተሰርዟል', 'Failed': 'አልተሳካም', 
  'Monitoring': 'ክትትል', 'Evaluations and follow-up': 'ግምገማና ክትትል', 'Excellent': 'እጅግ በጣም ጥሩ', 'Very good': 'በጣም ጥሩ', 'Needs improvement': 'ማሻሻል ያስፈልጋል', 'Poor': 'ደካማ', 'Never evaluated': 'ተገምግሞ አያውቅም', 'Evaluation is old': 'ግምገማው ያረጀ ነው', 'Low score': 'ዝቅተኛ ውጤት', 'Follow-up is due': 'ክትትሉ ጊዜው ደርሷል', 'Nothing to do': 'የሚደረግ ነገር የለም', 'Delete this evaluation? This cannot be undone.': 'ይህ ግምገማ ይሰረዝ? መመለስ አይቻልም።', 'Add an evaluation': 'ግምገማ ጨምር', 'Period it covers': 'የሚሸፍነው ጊዜ', 'For example: 2026 first half': 'ለምሳሌ፦ የ2026 የመጀመሪያ አጋማሽ', 'Date of evaluation': 'የግምገማ ቀን', 'Score': 'ውጤት', 'What went well': 'ጥሩ የሆነው', 'Concerns': 'ስጋቶች', 'Plan for the next period': 'ለቀጣዩ ጊዜ እቅድ', 'Follow up on (optional)': 'ክትትል የሚደረግበት ቀን (አማራጭ)', 'No evaluation yet. One is expected at least every {m} months.': 'ገና ግምገማ የለም። ቢያንስ በየ{m} ወሩ አንድ ይጠበቃል።', 'Follow-up done': 'ክትትሉ ተደርጓል', 'Follow up on {d}': 'ክትትል በ{d}', 'Mark follow-up as done': 'ክትትሉ ተደርጓል ብለህ ምዝገባ', 'Everyone who serves should be evaluated at least every {m} months. This list shows who has not been, who scored low, and whose follow-up is due.': 'የሚያገለግል ሁሉ ቢያንስ በየ{m} ወሩ መገምገም አለበት። ይህ ዝርዝር ያልተገመገሙትን፣ ዝቅተኛ ውጤት ያመጡትንና ክትትላቸው የደረሰውን ያሳያል።', 'Show': 'አሳይ', 'Name, church or position': 'ስም፣ አጥቢያ ወይም ኃላፊነት', 'Last evaluation': 'የመጨረሻ ግምገማ', 'Needs attention': 'ትኩረት የሚያስፈልገው', 'Nobody matches.': 'ማንም አልተገኘም።', 
  'The case number has not been sent again.': 'የጉዳይ ቁጥሩ ዳግም አልተላከም።', 'The case number was sent again {n} time(s). Last by {u} on {d}.': 'የጉዳይ ቁጥሩ ዳግም {n} ጊዜ ተልኳል። የመጨረሻው በ{u}፣ {d}።', '{n} message(s) did not reach the person.': '{n} መልእክት(ቶች) ለሰውየው አልደረሱም።', 'Sent often. Please check the person’s identity before sending it again.': 'ብዙ ጊዜ ተልኳል። ዳግም ከመላክዎ በፊት የሰውየውን ማንነት ያረጋግጡ።', 
  'ID card payment': 'የመታወቂያ ካርድ ክፍያ', 'A card is issued after its fee is paid and the payment is confirmed by the office.': 'ካርድ የሚሰጠው ክፍያው ከተከፈለና ጽሕፈት ቤቱ ክፍያውን ካረጋገጠ በኋላ ነው።', 'First card': 'የመጀመሪያ ካርድ', 'Renewal (new 5 years)': 'እድሳት (አዲስ 5 ዓመት)', 'Replacement (lost or damaged)': 'ምትክ (የጠፋ ወይም የተበላሸ)', 'Make the bill': 'ሂሳቡን አዘጋጅ', 'Cash at the office': 'በጽሕፈት ቤት በጥሬ ገንዘብ', 'Mobile banking': 'በሞባይል ባንኪንግ', 'Bank transfer': 'በባንክ ዝውውር', 'Waiting for payment': 'ክፍያ በመጠባበቅ ላይ', 'Payment is being checked': 'ክፍያው እየተረጋገጠ ነው', 'Paid': 'ተከፍሏል', 'The payment was not accepted:': 'ክፍያው አልተቀበለም፦', 'Pay to': 'የሚከፈልበት', 'How was it paid?': 'እንዴት ተከፈለ?', 'Receipt number': 'የደረሰኝ ቁጥር', 'Transaction reference': 'የግብይት ማጣቀሻ ቁጥር', 'Date paid': 'የተከፈለበት ቀን', 'Name of the person who paid': 'የከፈለው ሰው ስም', 'Record the cash payment': 'የጥሬ ገንዘብ ክፍያውን መዝግብ', 'Send for checking': 'ለማረጋገጥ ላክ', 'Cancel the bill': 'ሂሳቡን ሰርዝ', 'The office is checking the reference.': 'ጽሕፈት ቤቱ ማጣቀሻውን እያረጋገጠ ነው።', 'Issue and print the card': 'ካርዱን ስጥና አትም', 'Cards issued': 'የተሰጡ ካርዶች', 'ID card payments': 'የመታወቂያ ካርድ ክፍያዎች', 'Check payment references': 'የክፍያ ማጣቀሻዎችን አረጋግጥ', 'Is the reference {r} on the account statement, with the amount {a}?': 'ማጣቀሻ {r} በሂሳብ መግለጫው ላይ ከ{a} መጠን ጋር አለ?', 'Confirm the payment': 'ክፍያውን አረጋግጥ', 'Yes, confirm': 'አዎ፣ አረጋግጥ', 'Why is the payment not accepted?': 'ክፍያው ለምን አልተቀበለም?', 'Not accepted': 'አልተቀበለም', 'Check each mobile-banking or bank-transfer reference against the account statement. Only then is the card released.': 'እያንዳንዱን የሞባይል ባንኪንግ ወይም የባንክ ዝውውር ማጣቀሻ ከሂሳብ መግለጫ ጋር ያመሳስሉ። ያኔ ብቻ ካርዱ ይለቀቃል።', 'Nothing here.': 'እዚህ ምንም የለም።', 'entered by {u}': '{u} አስገብቷል', 'card issued': 'ካርዱ ተሰጥቷል', 'Someone else must confirm a payment you entered.': 'ያስገቡትን ክፍያ ሌላ ሰው ማረጋገጥ አለበት።', 'Confirm': 'አረጋግጥ', 'ID card fees and payment': 'የመታወቂያ ካርድ ክፍያና ዋጋ', 'Optional. When it is on, an ID card is issued only after its fee is paid (cash, mobile banking or bank transfer) and the office has confirmed the payment reference. Cards already issued stay free to print again. Leave it off until you need it.': 'አማራጭ ነው። ሲበራ የመታወቂያ ካርድ የሚሰጠው ክፍያው (በጥሬ ገንዘብ፣ በሞባይል ባንኪንግ ወይም በባንክ ዝውውር) ከተከፈለና ጽሕፈት ቤቱ የክፍያውን ማጣቀሻ ካረጋገጠ በኋላ ነው። ቀደም ብለው የተሰጡ ካርዶች ያለ ክፍያ እንደገና ሊታተሙ ይችላሉ። እስኪፈልጉት ድረስ ጠፍቶ ይቆይ።', 'Fee for the first card (Birr)': 'የመጀመሪያ ካርድ ዋጋ (ብር)', 'Fee for a renewal (Birr)': 'የእድሳት ዋጋ (ብር)', 'Fee for a replacement (Birr)': 'የምትክ ዋጋ (ብር)', 'Where to pay (shown on every bill)': 'የሚከፈልበት (በእያንዳንዱ ሂሳብ ላይ ይታያል)', 'Bank name, account name and number, mobile banking number…': 'የባንክ ስም፣ የሂሳብ ስምና ቁጥር፣ የሞባይል ባንኪንግ ቁጥር…', 'Church income and fees': 'የአጥቢያ ገቢና ክፍያዎች', 'Optional: church share and ID card fees': 'አማራጭ፦ የአጥቢያ ድርሻና የመታወቂያ ካርድ ዋጋ', 
  'Print the bill': 'ሂሳቡን አትም', 'Print the receipt': 'ደረሰኙን አትም', 'Payment receipt': 'የክፍያ ደረሰኝ', 'Bill for an ID card': 'የመታወቂያ ካርድ ሂሳብ', 'What is it for?': 'ለምንድን ነው?', 'Date of the bill': 'የሂሳቡ ቀን', 'Bill made by': 'ሂሳቡን ያዘጋጀው', 'Payment confirmed by': 'ክፍያውን ያረጋገጠው', 'Amount': 'መጠን', 'PAID': 'ተከፍሏል', 'Cashier / office': 'ገንዘብ ተቀባይ / ጽሕፈት ቤት', 'Office': 'ጽሕፈት ቤት', 'Person who paid': 'ክፍያውን የከፈለ ሰው', 'Write this code in the transfer note or give it to the cashier: {c}. Bring the receipt or the transaction number back to the office.': 'ይህን ኮድ በዝውውር ማስታወሻ ላይ ይጻፉ ወይም ለገንዘብ ተቀባዩ ይስጡ፦ {c}። ደረሰኙን ወይም የግብይት ቁጥሩን ይዘው ወደ ጽሕፈት ቤቱ ይመለሱ።', 
  'Cashier': 'ገንዘብ ተቀባይ', 'Cashier (takes payments)': 'ገንዘብ ተቀባይ (ክፍያ ይቀበላል)', 'Find the bill by its code or the name, take the payment, and give the person the receipt.': 'ሂሳቡን በኮዱ ወይም በስሙ ፈልገው፣ ክፍያውን ተቀብለው ደረሰኙን ለሰውየው ይስጡ።', 'Bill code, name or ID': 'የሂሳብ ኮድ፣ ስም ወይም መታወቂያ', 'Take the payment': 'ክፍያውን ተቀበል', 'Amount to receive': 'የሚቀበሉት መጠን', 'Record the payment and print the receipt': 'ክፍያውን መዝግብና ደረሰኙን አትም', 'Payment recorded for {c}. Give the person the receipt.': 'ለ{c} ክፍያው ተመዝግቧል። ደረሰኙን ለሰውየው ይስጡ።', 'Give the printed bill to the person. They pay at the cashier window and bring back the receipt. The card can be issued once the cashier has recorded the payment.': 'የታተመውን ሂሳብ ለሰውየው ይስጡ። በገንዘብ ተቀባይ መስኮት ይከፍላሉ፤ ደረሰኙንም ይዘው ይመለሳሉ። ገንዘብ ተቀባዩ ክፍያውን ከመዘገበ በኋላ ካርዱ ሊሰጥ ይችላል።', 
  'The cashier is away: officers may take payments': 'ገንዘብ ተቀባዩ የለም፦ ኦፊሰሮች ክፍያ ሊቀበሉ ይችላሉ', 'Switch this on only for the days the cashier is not there, and off again afterwards. Each payment shows who took it.': 'ገንዘብ ተቀባዩ በሌለባቸው ቀናት ብቻ ያብሩት፤ ከዚያ በኋላ መልሰው ያጥፉት። እያንዳንዱ ክፍያ ማን እንደተቀበለው ይታያል።', 
  'Who sends an issue to a department': 'ጉዳይን ወደ መምሪያ የሚልክ ማን ነው',
  'Reception can send an issue to a department directly': 'አቀባበል ጉዳይን በቀጥታ ወደ መምሪያ መላክ ይችላል',
  'On: the reception desk chooses the department and the issue goes there at once.': 'በርቷል፦ አቀባበል መምሪያውን ይመርጣል፣ ጉዳዩም ወዲያው ወደዚያ ይሄዳል።',
  'Off: when reception sends an issue, it goes to Sera Askiyajie, who chooses the department.': 'ጠፍቷል፦ አቀባበል ጉዳይ ሲልክ ወደ ሥራ አስኪያጁ ይሄዳል፤ መምሪያውን እሱ ይመርጣል።',
  'Father’s name': 'የአባት ስም',
  'Grandfather’s name': 'የአያት ስም',
  '{x}: please enter the father’s name.': '{x}፦ እባክዎ የአባት ስም ያስገቡ።',
  '{x}: please enter the grandfather’s name.': '{x}፦ እባክዎ የአያት ስም ያስገቡ።',
  'Already registered with this number:': 'በዚህ ቁጥር አስቀድሞ ተመዝግቧል፦',
  'The details are filled in. No new person is created.': 'መረጃው ተሞልቷል። አዲስ ሰው አይፈጠርም።',
  'Required for church members. If the number is already registered, the details are filled in for you.': 'ለቤተ ክርስቲያን አባላት ግዴታ ነው። ቁጥሩ አስቀድሞ ከተመዘገበ መረጃው በራሱ ይሞላል።',
  'Name, phone, ID or Sebeka number': 'ስም፣ ስልክ፣ መታወቂያ ወይም የሰበካ ቁጥር',
  'Search…': 'ፈልግ…',
  'No match': 'ምንም አልተገኘም',
  'Please attach at least one file (the letter, a scan or the evidence). Writing a description is optional.': 'እባክዎ ቢያንስ አንድ ፋይል (ደብዳቤው፣ ስካን ወይም ማስረጃ) ያያይዙ። መግለጫ መጻፍ አማራጭ ነው።',
  'Attach the letter, scans or evidence. At least one file is required. They are saved with the case.': 'ደብዳቤውን፣ ስካኖችን ወይም ማስረጃዎችን ያያይዙ። ቢያንስ አንድ ፋይል ያስፈልጋል። ከጉዳዩ ጋር ይቀመጣሉ።',
  'Describe the cause (optional)': 'ምክንያቱን ይግለጹ (አማራጭ)',
  '— choose —': '— ይምረጡ —',
  'People (HR)': 'ሰዎች (ሰው ሀብት)',
  'Positions people hold in a church': 'ሰዎች በቤተ ክርስቲያን የሚይዟቸው ኃላፊነቶች',
  'Positions': 'ኃላፊነቶች',
  'The choices shown for “Position” on an employee. Add your own, rename or switch one off. Positions already used by people cannot be deleted.': 'በሠራተኛ ላይ ለ«ኃላፊነት» የሚታዩ ምርጫዎች። የራስዎን ያክሉ፣ ስም ይቀይሩ ወይም ያጥፉ። ሰዎች የተጠቀሙባቸው ኃላፊነቶች አይሰረዙም።',
  'Your account could not be opened': 'መለያዎ ሊከፈት አልቻለም',
  'You are still signed in. This is usually a slow connection. Try again.': 'አሁንም ገብተዋል። ይህ በአብዛኛው የዘገየ ግንኙነት ነው። እንደገና ይሞክሩ።',
  'Sign in again': 'እንደገና ግባ',
  'means required. Everything else is optional.': 'ማለት ግዴታ ነው። ሌላው ሁሉ አማራጭ ነው።',
  'The end date cannot be before the start date.': 'የማብቂያ ቀን ከመጀመሪያ ቀን በፊት መሆን አይችልም።',
  'Backup schedule': 'የምትኬ መርሃ ግብር',
  'Back up automatically': 'በራስ-ሰር ምትኬ ያዝ',
  'Days': 'ቀናት',
  'Time (Addis Ababa)': 'ሰዓት (አዲስ አበባ)',
  'Keep copies for (days)': 'ቅጂዎችን የሚቆዩበት (ቀናት)',
  'Save schedule': 'መርሃ ግብሩን አስቀምጥ',
  'Backup schedule saved': 'የምትኬ መርሃ ግብር ተቀምጧል',
  'The backup will run at the time you chose (Addis Ababa time).': 'ምትኬው በመረጡት ሰዓት (በአዲስ አበባ ሰዓት) ይወሰዳል።',
  'The database and all uploaded documents are saved automatically on the schedule below: {s}. Keep a copy away from this computer too.': 'የውሂብ ጎታውና ሁሉም የተጫኑ ሰነዶች ከታች ባለው መርሃ ግብር በራስ-ሰር ይቀመጣሉ፦ {s}። ከዚህ ኮምፒውተር ውጭም ቅጂ ያስቀምጡ።',
  'Sera Askiyajie (manager)': 'ሰራ አስኪያጅ (ሥራ አስኪያጅ)',
  'Papas (head · final decision)': 'ፓትርያርክ ኃላፊ (የመጨረሻ ውሳኔ)',
  'Church member found': 'የቤተ ክርስቲያን አባል ተገኝቷል',
  'Create their staff accounts under Department staff.': 'የሠራተኞቻቸውን መለያዎች በ«የመምሪያ ሠራተኛ» ውስጥ ይፍጠሩ።',
  'The offices of your sub-city that receive issues. Add, rename or switch them off. Create their staff accounts under Department staff.': 'ጉዳዮችን የሚቀበሉ የክፍለ ከተማዎ ጽ/ቤቶች። ያክሉ፣ ስም ይቀይሩ ወይም ያጥፉ። የሠራተኞቻቸውን መለያዎች በ«የመምሪያ ሠራተኛ» ውስጥ ይፍጠሩ።',
  'Phone number must be 10 digits, starting 09 or 07': 'የስልክ ቁጥር 10 አኃዝ መሆን አለበት፤ በ09 ወይም በ07 ይጀምራል',
  'Cases from {x} stay with your sub-city. Send each issue to one of your departments, and send the case to the diocese when it needs the diocese.': 'የ{x} ጉዳዮች በክፍለ ከተማዎ ይቆያሉ። እያንዳንዱን ጉዳይ ወደ መምሪያዎ ይላኩ፤ ጉዳዩ ሀገረ ስብከቱን ሲፈልግ ወደ ሀገረ ስብከቱ ይላኩት።',
  'The case stays with your sub-city until you send it to the diocese.': 'ጉዳዩ ወደ ሀገረ ስብከቱ እስኪልኩት ድረስ በክፍለ ከተማዎ ይቆያል።',
  'Submit the case': 'ጉዳዩን አስገባ',
  'Choose what the issue is about. The office that handles it is chosen below.': 'ጉዳዩ ስለምን እንደሆነ ይምረጡ። የሚያስተናግደው ቢሮ ከታች ይመረጣል።',
  'Your username, role, department and job title are set by the administrator.': 'የተጠቃሚ ስምዎ፣ ሚናዎ፣ መምሪያዎና የሥራ መጠሪያዎ የሚወሰኑት በአስተዳዳሪው ነው።',
  'Front desk': 'የእንግዳ መቀበያ',
  'HR department officer': 'የሰው ሀብት መምሪያ ባለሙያ',
  'Sera Askiyajie': 'ሰራ አስኪያጅ',
  'Appointments for today': 'የዛሬ ቀጠሮዎች',
  'Find': 'ፈልግ',
  'The offices that receive issues (HR, Finance, Legal…). Add, rename or switch them off. Staff accounts are linked to a department in Users.': 'ጉዳዮችን የሚቀበሉ ቢሮዎች (ሰው ሀብት፣ ፋይናንስ፣ ሕግ…)። ያክሉ፣ ስም ይቀይሩ ወይም ያጥፉ። የሠራተኞች መለያ በ«ተጠቃሚዎች» ውስጥ ከመምሪያ ጋር ይያያዛል።',
  'Appointment moved to next week': 'ቀጠሮ ወደ ቀጣዩ ሳምንት ተላልፏል',
  'Office closed': 'ቢሮ ዝግ ነው',
  'Please come to the office': 'እባክዎ ወደ ቢሮ ይምጡ',
  'A case was sent to {x}': 'ጉዳይ ወደ {x} ተልኳል',
  'Needs your attention': 'ትኩረትዎን ይፈልጋል',
  'Choose a department': 'መምሪያ ይምረጡ',
  'Decision on the church reply': 'በቤተ ክርስቲያኑ ምላሽ ላይ ውሳኔ',
  'The church replied': 'ቤተ ክርስቲያኑ መልሷል',
  'The church did not agree': 'ቤተ ክርስቲያኑ አልተስማማም',
  'The administrator': 'አስተዳዳሪው',
  'Serve it first.': 'መጀመሪያ ያስተናግዱት።',
  'HR (personnel office)': 'ሰው ሀብት (የሠራተኞች ጽ/ቤት)',
  'Choices for position': 'የኃላፊነት ምርጫዎች',
  'The personnel office can change the list of positions only.': 'የሠራተኞች ጽ/ቤት የኃላፊነቶችን ዝርዝር ብቻ መቀየር ይችላል።',
  'My staff': 'የእኔ ሠራተኞች',
  'Head of unit': 'የክፍሉ ኃላፊ',
  'The head of a unit can add, deactivate and reset the passwords of the staff in the same unit.': 'የክፍሉ ኃላፊ በክፍሉ ውስጥ ያሉ ሠራተኞችን መጨመር፣ ማጥፋትና የይለፍ ቃል ማደስ ይችላል።',
  'Accounts for the people who work in your unit. You can add them, reset their passwords and switch them off. The administrator sets roles and job titles.': 'በክፍልዎ የሚሠሩ ሰዎች መለያዎች። መጨመር፣ የይለፍ ቃላቸውን ማደስና ማጥፋት ይችላሉ። ሚናና የሥራ መጠሪያ የሚወስነው አስተዳዳሪው ነው።',
  'Sera Askiyajie decides every case': 'ሰራ አስኪያጅ ሁሉንም ጉዳይ ይወስናል',
  'On: every case goes to Sera Askiyajie, who chooses the department. Departments prepare the work and tell Sera Askiyajie; she closes the case. Papas is not used.': 'በርቷል፦ ሁሉም ጉዳይ ወደ ሰራ አስኪያጅ ይሄዳል፤ እርሳቸው መምሪያውን ይመርጣሉ። መምሪያዎች ሥራውን ያዘጋጃሉ ለሰራ አስኪያጅም ይነግራሉ፤ ጉዳዩን የሚዘጉት እርሳቸው ናቸው። ፓፓስ አይሳተፉም።',
  'Off: departments can close their own issues and pass them up to Sera Askiyajie and Papas.': 'ጠፍቷል፦ መምሪያዎች የራሳቸውን ጉዳይ ሊዘጉና ወደ ሰራ አስኪያጅና ፓፓስ ሊያስተላልፉ ይችላሉ።',
  'This issue goes to Sera Askiyajie, who chooses the department.': 'ይህ ጉዳይ ወደ ሰራ አስኪያጅ ይሄዳል፤ መምሪያውን እርሳቸው ይመርጣሉ።',
  'Cases waiting for you': 'ለእርስዎ የሚጠብቁ ጉዳዮች',
  'New cases to send to a department, and work the departments are preparing for you. Open a case to choose the department. When the work is ready, finish it here.': 'ወደ መምሪያ የሚላኩ አዳዲስ ጉዳዮች እና መምሪያዎች ለእርስዎ እያዘጋጁ ያሉ ሥራዎች። መምሪያውን ለመምረጥ ጉዳዩን ይክፈቱ። ሥራው ሲዘጋጅ እዚህ ይጨርሱ።',
  'Follow the case in Telegram': 'ጉዳዩን በቴሌግራም ይከታተሉ',
  'QR code for Telegram': 'የቴሌግራም QR ኮድ',
  'Show this QR code to the person or send them the link. When they press Start in Telegram, they get the case number and every change of progress.': 'ይህን QR ኮድ ለሰውየው ያሳዩ ወይም አገናኙን ይላኩላቸው። በቴሌግራም Start ሲጫኑ የጉዳይ ቁጥሩን እና እያንዳንዱን የሂደት ለውጥ ያገኛሉ።',
  'Copy link': 'አገናኙን ቅዳ',
  'Print the paper for the person': 'ለሰውየው የሚሰጥ ወረቀት አትም',
  '{n} Telegram account(s) follow this case.': '{n} የቴሌግራም አካውንት(ቶች) ይህን ጉዳይ እየተከታተሉ ነው።',
  'Nobody follows this case in Telegram yet.': 'እስካሁን ማንም ይህን ጉዳይ በቴሌግራም አይከታተልም።',
  'Telegram is not switched on. The paper below has the online tracking code only.': 'ቴሌግራም አልበራም። ወረቀቱ የመስመር ላይ መከታተያ ኮድ ብቻ ይኖረዋል።',
  'Telegram': 'ቴሌግራም',
  'People follow their case in Telegram by scanning a QR code at the office. The values below are set only on the hosting page, never here.': 'ሰዎች በቢሮ የሚሰጥ QR ኮድ በመቃኘት ጉዳያቸውን በቴሌግራም ይከታተላሉ። ከታች ያሉት እሴቶች የሚቀመጡት በሆስቲንግ ገጹ ላይ ብቻ ነው፤ እዚህ አይደለም።',
  'Bot token (TELEGRAM_BOT_TOKEN)': 'የቦት ቶክን (TELEGRAM_BOT_TOKEN)',
  'Bot name (TELEGRAM_BOT_USERNAME)': 'የቦት ስም (TELEGRAM_BOT_USERNAME)',
  'Webhook secret (TELEGRAM_WEBHOOK_SECRET)': 'የዌብሁክ ሚስጥር (TELEGRAM_WEBHOOK_SECRET)',
  'Public address of the app (PUBLIC_URL)': 'የመተግበሪያው ይፋ አድራሻ (PUBLIC_URL)',
  'Bot': 'ቦት',
  'Connecting…': 'በማገናኘት ላይ…',
  'Telegram is connected. People can follow their case.': 'ቴሌግራም ተገናኝቷል። ሰዎች ጉዳያቸውን መከተል ይችላሉ።',
  'Not connected yet. Press Connect Telegram.': 'ገና አልተገናኘም። «Connect Telegram» ይጫኑ።',
  'Telegram reported a problem': 'ቴሌግራም ችግር ዘግቧል',
  'Reconnect': 'እንደገና አገናኝ',
  'Who sees what': 'ማን ምን ያያል',
  'To give tabs to one department only (for example Public Relations), open Departments and tick “Tabs for this department”. This table is for a whole role.': 'ለአንድ ክፍል ብቻ (ለምሳሌ ሕዝብ ግንኙነት) ገጾችን ለመስጠት ክፍሎች ገጽን ከፍተው «ለዚህ ክፍል የሚከፈቱ ገጾች» ላይ ምልክት ያድርጉ። ይህ ሰንጠረዥ ለሙሉ ሚና ነው።',
  'Tabs for this department': 'ለዚህ ክፍል የሚከፈቱ ገጾች',
  'Tick the tabs everyone in this department can open. Nothing is ticked by default.': 'በዚህ ክፍል ያሉ ሁሉ ሊከፍቷቸው የሚችሉ ገጾችን ምልክት ያድርጉ። በመጀመሪያ ምንም ምልክት የለም።',
  'Everyone in this department may send text messages to many phone numbers.': 'በዚህ ክፍል ያሉ ሁሉ ለብዙ ስልክ ቁጥሮች የጽሑፍ መልእክት መላክ ይችላሉ።',
  'Everyone in this department can see the messages that were sent.': 'በዚህ ክፍል ያሉ ሁሉ የተላኩ መልእክቶችን ማየት ይችላሉ።',
  'Add a title that is not in the list': 'በዝርዝሩ የሌለ ማዕረግ ጨምር',
  'New title': 'አዲስ ማዕረግ',
  'In Amharic (optional)': 'በአማርኛ (አማራጭ)',
  '“{c}” is not in the list of churches.': '“{c}” በአብያተ ክርስቲያናት ዝርዝር ውስጥ የለም።',
  'Sub-city of this church': 'የዚህ ቤተ ክርስቲያን ክፍለ ከተማ',
  'Add this church': 'ይህን ቤተ ክርስቲያን ጨምር',
  'Same message for everyone': 'ለሁሉም አንድ ዓይነት መልእክት',
  'A different message for each person': 'ለእያንዳንዱ የተለየ መልእክት',
  'Write one person per line: the phone number, then a bar |, then the name. In the message below write {name} where the name should go, for example: Dear {name}, … . If you leave the message empty, what you write after the bar is sent as the whole message.': 'በአንድ መስመር አንድ ሰው ይጻፉ፦ የስልክ ቁጥሩ፣ ከዚያ መስመር |፣ ከዚያ ስሙ። ከታች ባለው መልእክት ስሙ እንዲገባ በፈለጉበት ቦታ {name} ይጻፉ፤ ለምሳሌ፦ ክቡር {name}፣ … ። መልእክቱን ባዶ ካደረጉት ከመስመሩ በኋላ የጻፉት ሁሉ እንደ ሙሉ መልእክት ይላካል።',
  'Phone number | name or message': 'የስልክ ቁጥር | ስም ወይም መልእክት',
  '{n} messages ready': '{n} መልእክቶች ዝግጁ ናቸው',
  'A message is longer than 600 characters': 'አንድ መልእክት ከ600 ፊደል በላይ ነው',
  'Message with {name} (optional)': '{name} ያለበት መልእክት (አማራጭ)',
  'Send {n} personal messages?': '{n} የግል መልእክቶች ይላኩ?',
  'Salary (birr)': 'ደመወዝ (ብር)',
  'A phone number is needed for this position, so the church can always be reached.': 'ለዚህ ኃላፊነት የስልክ ቁጥር ያስፈልጋል፤ ቤተ ክርስቲያኑ ሁልጊዜ እንዲደረስበት።',
  'Not chosen yet — the office will find a place': 'ገና አልተመረጠም — ጽሕፈት ቤቱ ቦታ ይፈልጋል',
  'The office will see open places for the same position that pay at least the same salary, and choose one.': 'ጽሕፈት ቤቱ ለተመሳሳይ ኃላፊነት ክፍት የሆኑ፣ ቢያንስ ተመሳሳይ ደመወዝ የሚከፍሉ ቦታዎችን አይቶ አንዱን ይመርጣል።',
  'Salary is the same or higher': 'ደመወዙ እኩል ወይም የበለጠ ነው',
  'Salary not set yet': 'ደመወዙ ገና አልተሞላም',
  'Salary is lower': 'ደመወዙ ያንሳል',
  'place not chosen yet': 'ቦታ ገና አልተመረጠም',
  'Change place': 'ቦታ ቀይር',
  'Find places': 'ቦታዎችን ፈልግ',
  'Open places for the same position': 'ለተመሳሳይ ኃላፊነት ክፍት ቦታዎች',
  'No church has an open place for this position right now.': 'ለዚህ ኃላፊነት አሁን ክፍት ቦታ ያለው ቤተ ክርስቲያን የለም።',
  'Choose this place': 'ይህን ቦታ ምረጥ',
  'Start from a template (optional)': 'ከተዘጋጀ ቅጽ ጀምር (አማራጭ)',
  'Choose a template…': 'ቅጽ ይምረጡ…',
  'Save these words as a template': 'እነዚህን ቃላት እንደ ቅጽ አስቀምጥ',
  'Name of the template': 'የቅጹ ስም',
  'In a template, {church}, {sub_city} and {positions} are replaced by the church you choose.': 'በቅጽ ውስጥ {church}፣ {sub_city} እና {positions} በመረጡት ቤተ ክርስቲያን ይተካሉ።',
  'Remove the template “{f}”?': '«{f}» ቅጽ ይወገድ?',
  'Remove this template?': 'ይህ ቅጽ ይወገድ?',
  'Open positions: {c}': 'ክፍት የሥራ ቦታዎች፦ {c}',
  'Announce the open places': 'ክፍት ቦታዎችን አስታውቅ',
  'Announce': 'አስታውቅ',
  'Text': 'ጽሑፍ',
  'Also send it as a text message': 'በጽሑፍ መልእክትም ላክ',
  'Phone numbers, one per line': 'ስልክ ቁጥሮች፣ በአንድ መስመር አንድ',
  'The title and text above are sent as one message. Numbers start with 09 or 07.': 'ከላይ ያለው ርዕስና ጽሑፍ እንደ አንድ መልእክት ይላካል። ቁጥሮች በ09 ወይም 07 ይጀምራሉ።',
  'It is on the public home page.': 'በሕዝብ መነሻ ገጽ ላይ ወጥቷል።',
  '{n} texts sent.': '{n} የጽሑፍ መልእክቶች ተልከዋል።',
  'Texts were recorded but not sent: the provider is not switched on yet.': 'መልእክቶቹ ተመዝግበዋል ግን አልተላኩም፦ አቅራቢው ገና አልበራም።',
  'Fill in from an open place (optional)': 'ከክፍት ቦታ ሙላ (አማራጭ)',
  'Choose a church…': 'ቤተ ክርስቲያን ይምረጡ…',
  'Everyone in this department can read the Announcements page. They cannot send.': 'በዚህ ክፍል ያሉ ሁሉም የማስታወቂያዎች ገጽን ማንበብ ይችላሉ። መላክ አይችሉም።',
  'Text many people': 'ለብዙ ሰዎች የጽሑፍ መልእክት',
  'Send one text message to many phone numbers you type in, for example people who are not in the system. Every message is saved in Messages sent.': 'በጻፉት ብዙ ስልክ ቁጥሮች (ለምሳሌ በሲስተሙ ውስጥ ለሌሉ ሰዎች) አንድ የጽሑፍ መልእክት ይላኩ። እያንዳንዱ መልእክት «የተላኩ መልእክቶች» ውስጥ ይቀመጣል።',
  'Phone numbers': 'ስልክ ቁጥሮች',
  'One number per line, or separated by commas. Numbers start with 09 or 07.': 'በአንድ መስመር አንድ ቁጥር፣ ወይም በነጠላ ሰረዝ ተለይተው። ቁጥሮች በ09 ወይም 07 ይጀምራሉ።',
  '{n} valid numbers': '{n} ትክክለኛ ቁጥሮች',
  '{n} not valid: {x}': '{n} ትክክል አይደሉም፦ {x}',
  '{n} repeated': '{n} ተደግመዋል',
  'At most {n} numbers in one send': 'በአንድ ጊዜ ቢበዛ {n} ቁጥሮች',
  '{n} text message parts per person': 'ለእያንዳንዱ ሰው {n} የመልእክት ክፍል',
  'Send to {n} numbers': 'ለ{n} ቁጥሮች ላክ',
  'Send this message to {n} phone numbers?': 'ይህ መልእክት ለ{n} ስልክ ቁጥሮች ይላክ?',
  'Send the text message?': 'የጽሑፍ መልእክቱ ይላክ?',
  '{n} messages recorded, but not sent: the text message provider is not switched on yet.': '{n} መልእክቶች ተመዝግበዋል ግን አልተላኩም፦ የጽሑፍ መልእክት አቅራቢው ገና አልበራም።',
  '{n} messages sent.': '{n} መልእክቶች ተልከዋል።',
  '{n} failed. See Messages sent for the reason.': '{n} አልተላኩም። ምክንያቱን «የተላኩ መልእክቶች» ውስጥ ይመልከቱ።',
  '{n} repeated numbers were sent once.': '{n} የተደጋገሙ ቁጥሮች አንድ ጊዜ ተልከዋል።',
  'Not sent, these are not phone numbers:': 'አልተላኩም፣ እነዚህ ስልክ ቁጥሮች አይደሉም፦',
  'sent by': 'የላከው',
  'Open this issue again': 'ይህን ጉዳይ እንደገና ክፈት',
  'Why is this issue opened again?': 'ይህ ጉዳይ ለምን እንደገና ይከፈታል?',
  'Open it again': 'እንደገና ክፈት',
  'It goes back to its department (or to the desk if it had none) and the case is open again. The history keeps what was done before.': 'ወደ ክፍሉ (ክፍል ከሌለው ወደ ጽሕፈት ቤቱ) ይመለሳል፣ ጉዳዩም እንደገና ይከፈታል። ከዚህ በፊት የተሠራው በታሪኩ ውስጥ ይቆያል።',
  'Officers can finish any issue. Department staff always finish the issues sent to their own department, with a document attached. Sera Askiyajie and Papas can always give the decision.': 'ኦፊሰሮች ማንኛውንም ጉዳይ መጨረስ ይችላሉ። የክፍል ሠራተኞች ወደ ክፍላቸው የተላኩትን ጉዳዮች ሁልጊዜ በሰነድ አያይዘው ይጨርሳሉ። ሥራ አስኪያጁና ፓፓስ ሁልጊዜ ውሳኔ መስጠት ይችላሉ።',
  'Can register cases': 'ጉዳይ መመዝገብ ይችላል',
  'Staff of this department may register new cases themselves. Off until you switch it on.': 'የዚህ ክፍል ሠራተኞች አዳዲስ ጉዳዮችን ራሳቸው መመዝገብ ይችላሉ። እስክታበሩት ድረስ ጠፍቷል።',
  'Partly resolved': 'በከፊል ተፈትቷል',
  'Attach the paper or proof (required)': 'ወረቀቱን ወይም ማስረጃውን ያያይዙ (ግዴታ)',
  'Which department should do the next step?': 'የሚቀጥለውን ደረጃ የትኛው ክፍል ይሥራ?',
  'Why does it go there, and what was done so far?': 'ለምን ወደዚያ ይሄዳል፣ እስካሁንስ ምን ተሠራ?',
  'Attach the documents (optional)': 'ሰነዶቹን ያያይዙ (አማራጭ)',
  'Send to that department': 'ወደዚያ ክፍል ላክ',
  'These files were not saved, so nothing was sent: ': 'እነዚህ ፋይሎች አልተቀመጡም፣ ስለዚህ ምንም አልተላከም፡ ',
  'The documents are saved on the case first, so the next department can read them. Sera Askiyajie can still see everything.': 'ሰነዶቹ መጀመሪያ በጉዳዩ ላይ ይቀመጣሉ፣ ስለዚህ ቀጣዩ ክፍል ሊያነባቸው ይችላል። ሥራ አስኪያጁ ሁሉንም ማየት ይችላል።',
  'Send an issue to another department': 'ጉዳይን ወደ ሌላ ክፍል መላክ',
  'Department staff can pass an issue they received to another department, with a note and documents. Sera Askiyajie still sees it in the case history.': 'የክፍል ሠራተኞች የደረሳቸውን ጉዳይ በማስታወሻና በሰነድ ወደ ሌላ ክፍል ሊያስተላልፉ ይችላሉ። ሥራ አስኪያጁ በጉዳዩ ታሪክ ውስጥ ያየዋል።',
  'HR work': 'የሰው ሀብት ሥራ',
  'Everyone in this department also uses HR management.': 'በዚህ ክፍል ያሉ ሁሉም የሰው ሀብት አስተዳደርንም ይጠቀማሉ።',
  'Everyone in this department may post notices and open positions on the public home page.': 'በዚህ ክፍል ያሉ ሁሉም በሕዝብ መነሻ ገጽ ማስታወቂያና ክፍት የሥራ ቦታ ማውጣት ይችላሉ።',
  'Earlier cases of this person. Tap one to open it in a new tab.': 'የዚህ ሰው ቀደም ያሉ ጉዳዮች። ለመክፈት አንዱን ይጫኑ (በአዲስ ትር ይከፈታል)።',
  'brought the case': 'ጉዳዩን ያመጣ',
  'reported on': 'ክስ የቀረበበት',
  'called in': 'የተጠራ',
  'Role permissions': 'የሚና ፈቃዶች',
  'Choose a role, then tick what it may do on each page. View is reading, Create adds a new record, Change edits a record or takes an action on it, Delete removes. An unticked action is refused by the server. Unticking View also hides the page from the menu. A page can still show an error if another page needs to read its data. The Administrator always has everything.': 'ሚና ይምረጡ፣ ከዚያ በእያንዳንዱ ገጽ ላይ ምን ማድረግ እንደሚችል ምልክት ያድርጉ። «ማየት» ማንበብ ነው፣ «መፍጠር» አዲስ መዝገብ ይጨምራል፣ «መቀየር» መዝገብን ያስተካክላል ወይም በእሱ ላይ እርምጃ ይወስዳል፣ «መሰረዝ» ያስወግዳል። ምልክት ያልተደረገበት እርምጃ በሰርቨሩ ይከለከላል። «ማየት»ን ማንሳት ገጹን ከምናሌው ይደብቃል። ሌላ ገጽ ከዚህ ገጽ መረጃ ካስፈለገው ስህተት ሊያሳይ ይችላል። አስተዳዳሪው ሁልጊዜ ሁሉም አለው።',
  'Role': 'ሚና',
  'Create': 'መፍጠር',
  'Change': 'መቀየር',
  'This role has no pages that can be limited.': 'ለዚህ ሚና የሚገደብ ገጽ የለም።',
  'Allow everything for this role': 'ለዚህ ሚና ሁሉንም ፍቀድ',
  'Public notices': 'ለሕዝብ የሚወጡ ማስታወቂያዎች',
  'Notices and open positions shown on the public home page, where anyone can read them without signing in.': 'ማንም ሳይገባ ሊያነባቸው በሚችልበት የሕዝብ መነሻ ገጽ ላይ የሚታዩ ማስታወቂያዎችና ክፍት የሥራ ቦታዎች።',
  'Write a notice': 'ማስታወቂያ ጻፍ',
  'Change the notice': 'ማስታወቂያውን ቀይር',
  'Announcement': 'ማስታወቂያ',
  'Open position': 'ክፍት የሥራ ቦታ',
  'Apply by (optional)': 'የማመልከቻ ማብቂያ ቀን (አማራጭ)',
  'Show until (optional)': 'እስከ መቼ ይታይ (አማራጭ)',
  'After this date the notice disappears from the home page. Leave it empty to keep it until you remove it.': 'ከዚህ ቀን በኋላ ማስታወቂያው ከመነሻ ገጹ ይጠፋል። እስክታስወግዱት እንዲቆይ ባዶ ይተዉት።',
  'Put on the home page': 'በመነሻ ገጽ ላይ አውጣ',
  'Saved. It is now on the public home page.': 'ተቀምጧል። አሁን በሕዝብ መነሻ ገጽ ላይ ይታያል።',
  'No notices yet. Press “Write a notice”.': 'እስካሁን ማስታወቂያ የለም። «ማስታወቂያ ጻፍ» ይጫኑ።',
  'Remove “{f}” from the home page?': '«{f}»ን ከመነሻ ገጹ ይወገድ?',
  'Remove this notice?': 'ይህ ማስታወቂያ ይወገድ?',
  'Posts public notices': 'ለሕዝብ ማስታወቂያ ያወጣል',
  'This person can write notices and open positions that appear on the public home page.': 'ይህ ሰው በሕዝብ መነሻ ገጽ ላይ የሚታዩ ማስታወቂያዎችንና ክፍት የሥራ ቦታዎችን መጻፍ ይችላል።',
  'Ended': 'አብቅቷል',
  'Messages sent': 'የተላኩ መልዕክቶች',
  'Every text message and email the system sent to a person, with the case it was about and whether it went through.': 'ስርዓቱ ለሰዎች የላካቸው ሁሉም የጽሑፍ መልዕክቶችና ኢሜሎች፣ የትኛውን ጉዳይ እንደሚመለከቱና መድረሳቸው።',
  'Not really sent': 'በትክክል አልተላከም',
  'Failed': 'አልተላከም (ስህተት)',
  'last 7 days': 'ባለፉት 7 ቀናት',
  'Search by case number or phone / email': 'በጉዳይ ቁጥር ወይም በስልክ / ኢሜል ይፈልጉ',
  'Text and email': 'ጽሑፍና ኢሜል',
  'No messages match.': 'ምንም መልዕክት አልተገኘም።',
  'Reason': 'ምክንያት',
  '{n} message(s) in the last 7 days were only written to the server log and not delivered. Switch on the text message or email provider in the server settings.': 'ባለፉት 7 ቀናት ውስጥ {n} መልዕክት(ቶች) በአገልጋዩ መዝገብ ላይ ብቻ ተጽፈዋል እንጂ አልደረሱም። የጽሑፍ መልዕክት ወይም የኢሜል አቅራቢውን በአገልጋዩ ቅንብር ያብሩ።',
  'Announcements can be opened to any role. That role then only reads what was sent. It cannot send.': 'የማስታወቂያዎች ገጽ ለማንኛውም ሚና ሊከፈት ይችላል። ያ ሚና የተላከውን ብቻ ያነባል፤ መላክ አይችልም።',
  'Also uses HR management': 'የሰው ሀብት አስተዳደርንም ይጠቀማል',
  'This person keeps their own work and also sees HR management, with the same rights as the HR office.': 'ይህ ሰው የራሱን ሥራ እንደያዘ የሰው ሀብት አስተዳደርንም ያያል፤ መብቱም እንደ ሰው ሀብት ቢሮ ነው።',
  'Who can do what': 'ማን ምን ማድረግ ይችላል',
  'Action': 'ተግባር',
  'Finish (resolve) a case': 'ጉዳይን መጨረስ (መፍታት)',
  'Department staff can finish the issues sent to their own department. Officers can finish any issue. Sera Askiyajie and Papas can always give the decision.': 'የመምሪያ ሠራተኞች ወደ መምሪያቸው የተላኩ ጉዳዮችን መጨረስ ይችላሉ። ኦፊሰሮች ማንኛውንም ጉዳይ መጨረስ ይችላሉ። ሰራ አስኪያጅና ፓፓስ ሁልጊዜ ውሳኔ መስጠት ይችላሉ።',
  'Tick what each role is allowed to do. The server enforces it, so a role that is not ticked cannot do it even by another way. The Administrator never changes case work.': 'እያንዳንዱ ሚና ምን ማድረግ እንደሚችል ምልክት ያድርጉ። አገልጋዩ ያስፈጽመዋል፤ ስለዚህ ምልክት ያልተደረገበት ሚና በሌላ መንገድም ማድረግ አይችልም። አስተዳዳሪው የጉዳይ ሥራን በጭራሽ አይለውጥም።',
  'Send the result to Sera Askiyajie': 'ውጤቱን ለሰራ አስኪያጅ ላክ',
  'What did the department do or find? This is sent to Sera Askiyajie, who gives the decision.': 'መምሪያው ምን አደረገ ወይም ምን አገኘ? ይህ ውሳኔውን ለሚሰጡት ሰራ አስኪያጅ ይላካል።',
  'Send the result': 'ውጤቱን ላክ',
  'Issues sent to {x}. Open a case, do the work, then send the result to Sera Askiyajie, who gives the decision.': 'ወደ {x} የተላኩ ጉዳዮች። ጉዳዩን ከፍተው ሥራውን ይስሩ፣ ከዚያ ውጤቱን ውሳኔ ለሚሰጡት ለሰራ አስኪያጅ ይላኩ።',
  'You can still add notes. Sera Askiyajie closes the case.': 'አሁንም ማስታወሻ መጨመር ይችላሉ። ጉዳዩን የሚዘጉት ሰራ አስኪያጅ ናቸው።',
  'Choose the pages each role sees': 'እያንዳንዱ ሚና የሚያያቸውን ገጾች ይምረጡ',
  'Page': 'ገጽ',
  'Tick the pages each role sees in its menu. A page that is not ticked is hidden from that role. “My account” is always shown, and the Administrator always sees everything. A dash means the role does not have that page.': 'እያንዳንዱ ሚና በምናሌው የሚያያቸውን ገጾች ምልክት ያድርጉ። ምልክት ያልተደረገበት ገጽ ለዚያ ሚና ይደበቃል። «የእኔ መለያ» ሁልጊዜ ይታያል፤ አስተዳዳሪው ሁሉንም ያያል። ሰረዝ (–) ማለት ሚናው ያንን ገጽ የለውም ማለት ነው።',
  'Saved. People see the change the next time they open the app or reload.': 'ተቀምጧል። ሰዎች መተግበሪያውን በሚከፍቱበት ወይም በሚያድሱበት ጊዜ ለውጡን ያያሉ።',
  'Connect Telegram': 'ቴሌግራምን አገናኝ',
  'Set the missing values on the hosting page, then press Connect Telegram.': 'የጎደሉትን እሴቶች በሆስቲንግ ገጹ ላይ ያስቀምጡ፣ ከዚያ «ቴሌግራምን አገናኝ» ይጫኑ።',
  'Your case number': 'የጉዳይ ቁጥርዎ',
  'Follow in Telegram': 'በቴሌግራም ይከታተሉ',
  'Scan, then press Start. You get the case number and every change.': 'ይቃኙ፣ ከዚያ Start ይጫኑ። የጉዳይ ቁጥሩን እና እያንዳንዱን ለውጥ ያገኛሉ።',
  'Check the case online': 'ጉዳዩን በመስመር ላይ ይመልከቱ',
  'Scan, then write your case number and the phone number or email on the case.': 'ይቃኙ፣ ከዚያ የጉዳይ ቁጥርዎን እና በጉዳዩ ላይ ያለውን ስልክ ወይም ኢሜይል ይጻፉ።',
  'Keep this paper. Bring your case number when you come to the office.': 'ይህን ወረቀት ያስቀምጡ። ወደ ቢሮ ሲመጡ የጉዳይ ቁጥርዎን ይዘው ይምጡ።',
  'HR report': 'የሰው ሀብት ሪፖርት',
  'Client System': 'የባለጉዳይ ሥርዓት', 'Case Desk': 'የባለጉዳይ ሥርዓት',
  'Loading…': 'በመጫን ላይ…', 'Cancel': 'ተው', 'Save': 'አስቀምጥ', 'Edit': 'አስተካክል', 'Remove': 'አስወግድ', 'Open': 'ክፈት',
  'Open case': 'ጉዳዩን ክፈት', 'Search cases': 'ጉዳዮችን ፈልግ', 'Clear search': 'ፍለጋውን አጽዳ', 'All': 'ሁሉም', 'Unread': 'ያልተነበቡ',
  'Next →': 'ቀጣይ →', '← Previous': '← ቀዳሚ', '← Newer': '← አዲስ', 'Older →': 'የቆየ →', '← All cases': '← ሁሉም ጉዳዮች', '← Back': '← ተመለስ',
  'Name': 'ስም', 'Full name': 'ሙሉ ስም', 'Username': 'የተጠቃሚ ስም', 'Password': 'የይለፍ ቃል', 'Role': 'ሚና', 'Church': 'ቤተ ክርስቲያን',
  'Phone (optional)': 'ስልክ (አማራጭ)', '(optional)': '(አማራጭ)', 'Start typing…': 'መጻፍ ይጀምሩ…', 'Something went wrong. Please try again.': 'የሆነ ችግር ተፈጥሯል። እባክዎ እንደገና ይሞክሩ።',
  'Language': 'ቋንቋ', 'Theme': 'ገጽታ', 'Light': 'ብሩህ', 'Dark': 'ጨለማ', 'Automatic': 'ራስ-ሰር', 'Light mode': 'ብሩህ ገጽታ', 'Dark mode': 'ጨለማ ገጽታ', 'Same as device': 'እንደ መሣሪያው',
  // login
  'Welcome! Please sign in to continue.': 'እንኳን ደህና መጡ! ለመቀጠል እባክዎ ይግቡ።', 'Sign in': 'ግባ', 'Signing in…': 'በመግባት ላይ…', 'Wrong username or password': 'የተጠቃሚ ስም ወይም የይለፍ ቃል ትክክል አይደለም',
  // roles
  'Administrator': 'አስተዳዳሪ', 'Case officer': 'የጉዳይ ባለሙያ', 'Reception (door)': 'አቀባበል (በር)', 'Department staff': 'የመምሪያ ሠራተኛ',
  // statuses / categories / working
  'Open (status)': 'ክፍት', 'In a department': 'በመምሪያ ውስጥ', 'In court': 'በፍርድ ቤት', 'Resolved': 'የተፈታ', 'With the desk': 'በጠረጴዛው ላይ', 'Referred': 'የተላለፈ',
  'HR management': 'የሰው ሀብት አስተዳደር', 'Finance': 'ፋይናንስ', 'Management': 'አስተዳደር', 'Court matter': 'የፍርድ ቤት ጉዳይ', 'Not clear yet': 'ገና ግልጽ ያልሆነ',
  'Active employee': 'ንቁ ሠራተኛ', 'Leader / priest': 'መሪ / ካህን', 'Retired': 'ጡረታ የወጣ', 'Suspended': 'የታገደ', 'Contract': 'የኮንትራት', 'Volunteer': 'በጎ ፈቃደኛ',
  'Church member (not an employee)': 'የቤተ ክርስቲያን አባል (ሠራተኛ ያልሆነ)', 'Human Resources': 'የሰው ሀብት', 'Legal': 'የሕግ',
  'Any kind of issue': 'ማንኛውም ዓይነት ጉዳይ',
  // dashboard
  'Total cases': 'ጠቅላላ ጉዳዮች', 'Still active': 'አሁንም በሂደት ላይ', 'Waiting in departments': 'በመምሪያዎች የሚጠባበቁ', 'issues sent, not yet resolved': 'የተላኩ፣ ገና ያልተፈቱ ጉዳዮች',
  'Expected today': 'ዛሬ የሚጠበቁ', 'Court, not acknowledged': 'በፍርድ ቤት፣ ያልተረጋገጠ', 'People served': 'አገልግሎት ያገኙ ሰዎች', 'Churches reached': 'የደረስንባቸው አብያተ ክርስቲያናት',
  'Letters issued': 'የተሰጡ ደብዳቤዎች', 'Church members reporting': 'ጉዳይ ያቀረቡ የቤተ ክርስቲያን አባላት', 'not employees': 'ሠራተኞች ያልሆኑ', 'Employees reported on': 'ክስ የቀረበባቸው ሠራተኞች',
  'Repeat complaints': 'ተደጋጋሚ ቅሬታዎች', 'employees in 2+ cases': 'በ2 እና ከዚያ በላይ ጉዳዮች ያሉ ሠራተኞች', 'Cases per day': 'በቀን የሚመዘገቡ ጉዳዮች', 'last 30 days': 'ያለፉት 30 ቀናት',
  'Cases per day, last 30 days': 'በቀን የሚመዘገቡ ጉዳዮች፣ ያለፉት 30 ቀናት', 'Cases by status': 'ጉዳዮች በደረጃ', 'What people bring': 'ሰዎች የሚያመጡት', 'issues by type': 'ጉዳዮች በዓይነት',
  'Issues by department': 'ጉዳዮች በመምሪያ', 'waiting vs resolved': 'የሚጠባበቁ እና የተፈቱ', 'resolved': 'የተፈቱ', 'waiting': 'የሚጠባበቁ', 'Busiest churches': 'ብዙ ጉዳይ ያላቸው አብያተ ክርስቲያናት',
  'Latest cases': 'የቅርብ ጊዜ ጉዳዮች', 'No cases yet.': 'ገና ምንም ጉዳይ የለም።', 'No departments yet.': 'ገና ምንም መምሪያ የለም።', 'Nothing to show yet.': 'ገና የሚታይ ነገር የለም።',
  'Loading your reports…': 'ሪፖርቶችዎ በመጫን ላይ…', 'cases': 'ጉዳዮች', 'people did not come back on time': 'ሰዎች በተባለው ጊዜ አልተመለሱም', 'expected at the door today': 'ዛሬ በበር የሚጠበቁ',
  'Good morning': 'እንደምን አደሩ', 'Good afternoon': 'እንደምን ዋሉ', 'Good evening': 'እንደምን አመሹ',
  // cases list / detail
  'Every report and request that came to the desk.': 'ወደ ጠረጴዛው የመጡ ሁሉም ሪፖርቶችና ጥያቄዎች።', 'Filter this list by name, church or case code…': 'ዝርዝሩን በስም፣ በቤተ ክርስቲያን ወይም በጉዳይ ኮድ አጣራ…',
  'No cases match your search.': 'ከፍለጋዎ ጋር የሚመሳሰል ጉዳይ የለም።', 'No cases yet. Register the first one!': 'ገና ምንም ጉዳይ የለም። የመጀመሪያውን ይመዝግቡ!',
  'Case code': 'የጉዳይ ኮድ', 'Copy code': 'ኮዱን ቅዳ', 'Copied': 'ተቀድቷል', 'Person is here': 'ሰውየው መጥተዋል',
  'Case registered.': 'ጉዳዩ ተመዝግቧል።', 'Give this code to the person. They can quote it when they come back, and staff can type it to find the case at once.': 'ይህንን ኮድ ለሰውየው ይስጡ። ሲመለሱ ሊጠቅሱት ይችላሉ፤ ሠራተኞችም ጉዳዩን ወዲያውኑ ለማግኘት ሊጽፉት ይችላሉ።',
  'Issues': 'ጉዳዮች (ንዑስ ጉዳዮች)', 'each issue is a sub-case with its own status, department and files': 'እያንዳንዱ ጉዳይ የራሱ ደረጃ፣ መምሪያና ፋይሎች ያሉት ንዑስ ጉዳይ ነው',
  'No detail written yet.': 'ገና ዝርዝር አልተጻፈም።', 'Send to department': 'ወደ መምሪያ ላክ', 'Send to another department': 'ወደ ሌላ መምሪያ ላክ', 'Mark resolved': 'እንደተፈታ ምልክት አድርግ',
  'Take to court': 'ወደ ፍርድ ቤት ውሰድ', 'Attach file': 'ፋይል አያይዝ', 'Acknowledge': 'አረጋግጥ', 'waiting for the admin to acknowledge': 'አስተዳዳሪው እንዲያረጋግጥ በመጠባበቅ ላይ',
  'Department': 'መምሪያ', 'Choose…': 'ይምረጡ…', 'Person comes back on': 'ሰውየው የሚመለሱበት ቀን', 'Note for the department (optional)': 'ለመምሪያው የሚሆን ማስታወሻ (አማራጭ)',
  'Send now': 'አሁን ላክ', 'Sending…': 'በመላክ ላይ…', 'The department is notified straight away, and the person will show in the door queue on that day.': 'መምሪያው ወዲያውኑ ይነገረዋል፤ ሰውየውም በዚያ ቀን በበር ወረፋ ውስጥ ይታያል።',
  'What was done? (the desk and admin are notified)': 'ምን ተደረገ? (ጠረጴዛውና አስተዳዳሪው ይነገራቸዋል)', 'What was done? (this is sent to the desk)': 'ምን ተደረገ? (ይህ ለጠረጴዛው ይላካል)',
  'Attach the paper or proof (optional)': 'ወረቀቱን ወይም ማስረጃውን ያያይዙ (አማራጭ)', 'Confirm resolved': 'መፈታቱን አረጋግጥ',
  'Court details (optional)': 'የፍርድ ቤት ዝርዝር (አማራጭ)', 'Court, case number, next hearing…': 'ፍርድ ቤት፣ የመዝገብ ቁጥር፣ ቀጣይ ቀጠሮ…', 'Mark as in court': 'በፍርድ ቤት እንዳለ ምልክት አድርግ',
  'The admin is notified and must acknowledge it.': 'አስተዳዳሪው ይነገረዋል፤ ማረጋገጥም አለበት።',
  'Discussion notes': 'የውይይት ማስታወሻ', 'No notes were written.': 'ምንም ማስታወሻ አልተጻፈም።', 'Letter issued': 'ደብዳቤ ተሰጥቷል', 'Letter not issued yet': 'ደብዳቤ ገና አልተሰጠም',
  'Undo': 'ቀልብስ', 'Mark as issued': 'እንደተሰጠ ምልክት አድርግ', 'History': 'ታሪክ', 'Add a note to the history…': 'በታሪኩ ላይ ማስታወሻ ጨምር…', 'Add note': 'ማስታወሻ ጨምር',
  'Reported by': 'ያቀረቡት', 'Who it is about': 'ጉዳዩ ስለ ማን ነው', 'No one in particular. This is a request or general matter.': 'የተለየ ሰው የለም። ይህ ጥያቄ ወይም አጠቃላይ ጉዳይ ነው።',
  'Related cases': 'ተዛማጅ ጉዳዮች', 'Add a sub-case': 'ንዑስ ጉዳይ ጨምር', 'New sub-case': 'አዲስ ንዑስ ጉዳይ', 'Add sub-case': 'ንዑስ ጉዳይ ጨምር', 'Please describe the new sub-case, or mark it “Not clear yet”': 'እባክዎ አዲሱን ንዑስ ጉዳይ ይግለጹ ወይም “ገና ግልጽ አይደለም” ይምረጡ', 'Employee ID (given by the church)': 'የሠራተኛ መታወቂያ ቁጥር (በቤተ ክርስቲያኗ የተሰጠ)', 'Employee found': 'ሠራተኛው ተገኝቷል', 'No one with this ID yet. Fill in the details below and they will be saved with this ID.': 'በዚህ መታወቂያ የተመዘገበ ሰው የለም። ከታች ዝርዝሩን ይሙሉ፤ ከዚህ መታወቂያ ጋር ይቀመጣል።', 'Employees': 'ሠራተኞች', 'Register employee': 'ሠራተኛ መዝግብ', 'Edit employee': 'ሠራተኛ አስተካክል', 'Profession': 'ሙያ', 'Position at the church': 'በቤተ ክርስቲያኑ ያለ ኃላፊነት', 'Import list': 'ዝርዝር አስገባ', 'Date of birth': 'የትውልድ ቀን', 'Hired on': 'የተቀጠረበት ቀን', 'Address': 'አድራሻ', 'Gender': 'ፆታ', 'Male': 'ወንድ', 'Female': 'ሴት', 'Notes': 'ማስታወሻ', 'Working status': 'የሥራ ሁኔታ', 'Employee ID (12 digits) or the church’s own number': 'የሠራተኛ መታወቂያ (12 አኃዝ) ወይም የቤተ ክርስቲያኑ ቁጥር', 'No one with this number yet. Fill in the details below; a new employee ID is created when the case is saved.': 'በዚህ ቁጥር የተመዘገበ ሰው የለም። ዝርዝሩን ይሙሉ፤ ጉዳዩ ሲቀመጥ አዲስ የሠራተኛ መታወቂያ ይፈጠራል።', 'The employee ID (12 digits) is created automatically when you save.': 'የሠራተኛ መታወቂያ (12 አኃዝ) ሲያስቀምጡ በራሱ ይፈጠራል።', 'Employee ID': 'የሠራተኛ መታወቂያ', 'Church number': 'የቤተ ክርስቲያን ቁጥር', 'Print ID card': 'መታወቂያ አትም', 'Church’s own number (optional)': 'የቤተ ክርስቲያኑ ቁጥር (አማራጭ)', 'Identity': 'ማንነት', 'Spiritual life': 'መንፈሳዊ ሕይወት', 'Work and contact': 'ሥራና አድራሻ', 'Personal': 'የግል', 'Work': 'ሥራ', 'First name': 'ስም', 'Middle name (father’s name)': 'የአባት ስም', 'Last name (grandfather’s name)': 'የአያት ስም', 'Middle name': 'የአባት ስም', 'Last name': 'የአያት ስም', 'Mother’s name': 'የእናት ስም', 'Christian name': 'የክርስትና ስም', 'Father confessor': 'የንስሐ አባት', 'Service in the church': 'በቤተ ክርስቲያን ያለ አገልግሎት', 'Service': 'አገልግሎት', 'Ordained on': 'የተሾመበት ቀን', 'Photo': 'ፎቶ', 'Add photo': 'ፎቶ ጨምር', 'Change photo': 'ፎቶ ቀይር', 'Renew card': 'ካርድ አድስ', 'Card valid until': 'ካርዱ የሚያገለግልበት እስከ', 'Expired': 'ጊዜው አልፏል', 'Layperson': 'ምእመን', 'Deacon': 'ዲያቆን', 'Priest': 'ካህን', 'Monk': 'መነኩሴ', 'Nun': 'መነኩሲት', 'Chanter': 'ዘማሪ', 'Teacher': 'መምህር', 'Other': 'ሌላ', 'See cases': 'ጉዳዮችን እይ', 'Church’s own number': 'የቤተ ክርስቲያኑ ቁጥር', 'Remove this document?': 'ይህን ሰነድ ልሰርዘው?', 'Renew the card for five more years?': 'ካርዱን ለአምስት ዓመት ላድስ?', 'Card renewed ': 'ካርዱ ታድሷል ', 'Please allow pop-ups to print the card.': 'ካርዱን ለማተም እባክዎ ብቅ-ባዮችን ይፍቀዱ።', 'Nothing recorded yet.': 'ገና ምንም አልተመዘገበም።', 'No documents yet.': 'ገና ሰነድ የለም።', 'mother': 'እናት', '{n} people on the list. Type an employee ID when registering a case to bring back all their details.': 'በዝርዝሩ ውስጥ {n} ሰዎች አሉ። ጉዳይ ሲመዘግቡ የሠራተኛ መታወቂያ ቁጥር ይጻፉ፤ ሙሉ ዝርዝራቸው ይመጣል።', 'Yes': 'አዎ', 'Remove this file?': 'ይህ ፋይል ይወገድ?', 'Renew the card?': 'ካርዱ ይታደስ?', 'Renew': 'አድስ', 'The new card will be valid for five more years from today.': 'አዲሱ ካርድ ከዛሬ ጀምሮ ለአምስት ዓመት ያገለግላል።', 'New password for {n} (min 8 characters):': 'ለ{n} አዲስ የይለፍ ቃል (ቢያንስ 8 ቁምፊ):', 'Please type at least {n} characters.': 'እባክዎ ቢያንስ {n} ቁምፊ ይጻፉ።', 'Please check this field.': 'እባክዎ ይህን መስክ ያረጋግጡ።', 'Your session has ended. Please sign in again.': 'ክፍለ ጊዜዎ አብቅቷል። እባክዎ እንደገና ይግቡ።', 'Cannot reach the server. Please check the connection and try again.': 'ከአገልጋዩ ጋር መገናኘት አልተቻለም። እባክዎ ግንኙነቱን ያረጋግጡ እና እንደገና ይሞክሩ።', 'Remove “{f}”?': '“{f}” ይወገድ?', 'Addis Ababa Diocese': 'የአዲስ አበባ ሀገረ ስብከት', 'Education': 'ትምህርት', 'Spiritual education': 'መንፈሳዊ ትምህርት', 'Secular education': 'ዘመናዊ ትምህርት', 'Service history': 'የአገልግሎት ታሪክ', 'Level or course': 'ደረጃ ወይም ኮርስ', 'Field of study': 'የትምህርት ዘርፍ', 'School or college': 'ትምህርት ቤት ወይም ኮሌጅ', 'Start year': 'የገባበት ዓመት', 'End year': 'የጨረሰበት ዓመት', 'Completed': 'ጨርሷል', 'studying': 'በመማር ላይ', 'now': 'አሁን', 'Current': 'አሁን ያለበት', 'Add a place of service': 'የአገልግሎት ቦታ ጨምር', 'Church or office': 'ቤተ ክርስቲያን ወይም ቢሮ', 'Position': 'ኃላፊነት', 'From': 'ከ', 'Until (leave empty if still serving)': 'እስከ (አሁንም እያገለገለ ከሆነ ባዶ ይተዉ)', 'Remove this record?': 'ይህ መዝገብ ይወገድ?', 'School': 'ትምህርት ቤት', 'Add': 'ጨምር', 'Login': 'ግባ', 'Login to the platform': 'ወደ መድረኩ ግባ', 'What the platform offers': 'መድረኩ የሚያቀርበው', '← Home': '← መነሻ', 'Ethiopian Orthodox Tewahedo Church': 'የኢትዮጵያ ኦርቶዶክስ ተዋሕዶ ቤተ ክርስቲያን', 'Addis Ababa Diocese Client Management System': 'የአዲስ አበባ ሀገረ ስብከት የባለጉዳይ አስተዳደር ሥርዓት', 'One place to receive, follow and close the cases that reach the diocese from its churches.': 'ከአብያተ ክርስቲያናት ወደ ሀገረ ስብከቱ የሚመጡ ጉዳዮችን ለመቀበል፣ ለመከታተልና ለመዝጋት አንድ ቦታ።', 'Register a case in minutes': 'ጉዳይን በደቂቃዎች ውስጥ ይመዝግቡ', 'Record who came, who it is about and what happened. A short code is created so anyone at the desk can find the case again.': 'ማን እንደመጣ፣ ስለ ማን እንደሆነና ምን እንደተፈጠረ ይመዝግቡ። በጠረጴዛው ያለ ሁሉ ጉዳዩን እንደገና እንዲያገኘው አጭር ኮድ ይፈጠራል።', 'Send issues to the right department': 'ጉዳዮችን ወደ ትክክለኛው ክፍል ይላኩ', 'Each issue goes to HR, Finance, Management or Legal, with a return date. The department sees it in its own inbox.': 'እያንዳንዱ ጉዳይ ከመመለሻ ቀን ጋር ወደ ሰው ሀብት፣ ፋይናንስ፣ አመራር ወይም ሕግ ይላካል። ክፍሉ በራሱ የገቢ መልእክት ሳጥን ያየዋል።', 'Everyone is told at once': 'ሁሉም በአንድ ጊዜ ይነገራል', 'When a department resolves an issue, the person who registered it and the administrator are notified in the app.': 'አንድ ክፍል ጉዳይን ሲፈታ፣ የመዘገበው ሰውና አስተዳዳሪው በመተግበሪያው ማሳወቂያ ይደርሳቸዋል።', 'Employee directory and ID cards': 'የሠራተኞች መዝገብና መታወቂያ ካርዶች', 'A 12-digit employee ID, photo, spiritual and secular education, service history and a printable card with a QR code.': 'ባለ 12 አኃዝ የሠራተኛ መታወቂያ፣ ፎቶ፣ መንፈሳዊና ዘመናዊ ትምህርት፣ የአገልግሎት ታሪክና የQR ኮድ ያለው የሚታተም ካርድ።', 'Each person sees only their cases': 'እያንዳንዱ ሰው የራሱን ጉዳዮች ብቻ ያያል', 'Cases open only to the people who registered them, the departments they were sent to, and anyone the administrator adds.': 'ጉዳዮች የሚከፈቱት ለመዘገቡት ሰዎች፣ ለተላኩላቸው ክፍሎችና አስተዳዳሪው ለጨመራቸው ሰዎች ብቻ ነው።', 'Reports for the diocese': 'ለሀገረ ስብከቱ ሪፖርቶች', 'Cases per day, by status, by department and by church, so the diocese can see where help is needed.': 'በቀን፣ በሁኔታ፣ በክፍልና በቤተ ክርስቲያን የተከፋፈሉ ጉዳዮች፤ ሀገረ ስብከቱ እርዳታ የሚያስፈልግበትን እንዲያይ።', 'Ready to continue?': 'ለመቀጠል ዝግጁ ነዎት?', 'Sign in with the account the administrator gave you.': 'አስተዳዳሪው በሰጠዎት መለያ ይግቡ።', 'Find an existing person': 'ነባር ሰው ፈልግ', 'Name, phone or ID number': 'ስም፣ ስልክ ወይም መታወቂያ ቁጥር', 'No one found. Fill in the details below to add a new person.': 'ማንም አልተገኘም። አዲስ ሰው ለመጨመር ዝርዝሩን ከታች ይሙሉ።', 'Choose an Excel (.xlsx) or CSV file': 'የኤክሴል (.xlsx) ወይም CSV ፋይል ይምረጡ', 'Download the template': 'ናሙናውን አውርድ', 'Or paste': 'ወይም ለጥፍ', 'No church names found in this file.': 'በዚህ ፋይል ውስጥ የቤተ ክርስቲያን ስም አልተገኘም።', 'The list is empty. The first line must hold the column names, then one employee per line.': 'ዝርዝሩ ባዶ ነው። የመጀመሪያው መስመር የአምዶች ስም፣ ከዚያ በመስመር አንድ ሠራተኛ መያዝ አለበት።', 'Upload an Excel (.xlsx) or CSV file with one church per row. Use a column called “name”, or put the names in the first column. Names already on the list are skipped.': 'በአንድ ረድፍ አንድ ቤተ ክርስቲያን ያለው የኤክሴል (.xlsx) ወይም CSV ፋይል ይጫኑ። “name” የሚል አምድ ይጠቀሙ ወይም ስሞቹን በመጀመሪያው አምድ ያስቀምጡ። ቀድሞ ያሉ ስሞች ይዘለላሉ።', 'Summary': 'ማጠቃለያ', 'Time period': 'የጊዜ ክልል', 'This month': 'ይህ ወር', 'Last 30 days': 'ያለፉት 30 ቀናት', 'All time': 'ሁሉም ጊዜ', 'Choose dates': 'ቀን ምረጥ', 'To': 'እስከ', '{a} cases in this period · {b} still being handled.': 'በዚህ ጊዜ {a} ጉዳዮች · {b} አሁንም በመስተናገድ ላይ።', 'Showing all cases since the start.': 'ከመጀመሪያ ጀምሮ ሁሉም ጉዳዮች ይታያሉ።', 'Showing cases registered {r}.': 'የተመዘገቡ ጉዳዮች ይታያሉ፦ {r}።', 'All cases in one place. Choose a period, then narrow down by status, department or name.': 'ሁሉም ጉዳዮች በአንድ ቦታ። ጊዜ ይምረጡ፣ ከዚያ በሁኔታ፣ በክፍል ወይም በስም ያጥቡ።', 'Any status': 'ማንኛውም ሁኔታ', 'Any department': 'ማንኛውም ክፍል', 'Name, church or case code': 'ስም፣ ቤተ ክርስቲያን ወይም የጉዳይ ኮድ', 'Issues resolved': 'የተፈቱ', 'Waiting on a church comment': 'የቤተ ክርስቲያን አስተያየት የሚጠብቁ', 'Waiting for your decision': 'ውሳኔዎን የሚጠብቁ', 'Church replies waiting for the administrator': 'አስተዳዳሪውን የሚጠብቁ የቤተ ክርስቲያን ምላሾች', 'Decide': 'ወስን', 'By status': 'በሁኔታ', 'By type of issue': 'በጉዳይ ዓይነት', 'By department': 'በክፍል', 'By church': 'በቤተ ክርስቲያን', 'All cases in this view': 'በዚህ እይታ ያሉ ሁሉም ጉዳዮች', 'Download as CSV': 'እንደ CSV አውርድ', 'No cases match these filters.': 'ከእነዚህ ማጣሪያዎች ጋር የሚስማማ ጉዳይ የለም።', 'Nothing in this period.': 'በዚህ ጊዜ ምንም የለም።', 'Code': 'ኮድ', 'Registered': 'የተመዘገበ', 'Status': 'ሁኔታ', 'about': 'ስለ', 'Church comment in progress': 'የቤተ ክርስቲያን አስተያየት በሂደት ላይ', 'Previous': 'ቀዳሚ', 'Next': 'ቀጣይ', 'Page {a} of {b}': 'ገጽ {a} ከ {b}', 'Very many cases match. Showing the newest 5000; narrow the period to see them all.': 'እጅግ ብዙ ጉዳዮች ተገኝተዋል። አዲሶቹ 5000 ይታያሉ፤ ሁሉንም ለማየት ጊዜውን ያጥቡ።', '{n}% resolved': '{n}% ተፈቷል', 'Waiting for the church': 'ቤተ ክርስቲያኑን በመጠበቅ ላይ', 'Church replied · waiting for the administrator': 'ቤተ ክርስቲያኑ መልሷል · አስተዳዳሪውን በመጠበቅ ላይ', 'Decided · church agreed': 'ተወስኗል · ቤተ ክርስቲያኑ ተስማምቷል', 'Church did not agree': 'ቤተ ክርስቲያኑ አልተስማማም', 'Comments to the church': 'ለቤተ ክርስቲያን የሚላኩ አስተያየቶች', 'Send a comment to the church. When the church replies, record what they found and attach their letter. The administrator then discusses it and decides.': 'ለቤተ ክርስቲያኑ አስተያየት ይላኩ። ቤተ ክርስቲያኑ ሲመልስ ያገኘውን ይመዝግቡ፣ ደብዳቤውንም ያያይዙ። አስተዳዳሪው ተወያይቶ ይወስናል።', 'Comment sent to the church': 'ወደ ቤተ ክርስቲያኑ የተላከ አስተያየት', 'What the church found and replied': 'ቤተ ክርስቲያኑ ያገኘውና የመለሰው', 'Recorded by': 'የመዘገበው', 'Administrator’s decision': 'የአስተዳዳሪው ውሳኔ', 'the church agreed': 'ቤተ ክርስቲያኑ ተስማምቷል', 'the church did not agree': 'ቤተ ክርስቲያኑ አልተስማማም', 'Everyone on this case was notified. The church can reply again below and the administrator can decide again.': 'በዚህ ጉዳይ ያሉ ሁሉ ተነግሯቸዋል። ቤተ ክርስቲያኑ ከታች እንደገና መመለስ ይችላል፣ አስተዳዳሪውም እንደገና መወሰን ይችላል።', 'Record a new reply from the church': 'አዲስ የቤተ ክርስቲያን ምላሽ ይመዝግቡ', 'Record the church’s reply': 'የቤተ ክርስቲያኑን ምላሽ ይመዝግቡ', 'What did the church find? Write their answer here and attach their letter or evidence.': 'ቤተ ክርስቲያኑ ምን አገኘ? መልሱን እዚህ ይጻፉ፣ ደብዳቤውን ወይም ማስረጃውን ያያይዙ።', 'Save the church’s reply': 'የቤተ ክርስቲያኑን ምላሽ አስቀምጥ', 'Your discussion and decision': 'ውይይትዎና ውሳኔዎ', 'Based on the church’s findings, what is decided?': 'በቤተ ክርስቲያኑ ግኝት መሠረት ምን ተወሰነ?', 'The church agrees': 'ቤተ ክርስቲያኑ ተስማምቷል', 'The church does not agree': 'ቤተ ክርስቲያኑ አልተስማማም', 'Save the decision and tell everyone': 'ውሳኔውን አስቀምጥ ለሁሉም አሳውቅ', 'Which issue is it about? (optional)': 'ስለየትኛው ጉዳይ ነው? (አማራጭ)', 'The whole case': 'ሙሉው ጉዳይ', 'Issue': 'ጉዳይ', 'Comment for the church': 'ለቤተ ክርስቲያኑ አስተያየት', 'What do you need the church to explain, check or send?': 'ቤተ ክርስቲያኑ ምን እንዲያብራራ፣ እንዲፈትሽ ወይም እንዲልክ ይፈልጋሉ?', 'Send comment to the church': 'አስተያየቱን ለቤተ ክርስቲያኑ ላክ', 'Attach files (PDF, image, Word, Excel · up to 10 MB each)': 'ፋይሎችን ያያይዙ (PDF፣ ምስል፣ Word፣ Excel · እስከ 10 MB)', 'Comment to the church': 'ለቤተ ክርስቲያን አስተያየት', 'Church reply': 'የቤተ ክርስቲያን ምላሽ', 'The comment was sent, but these files were not saved: {f}': 'አስተያየቱ ተልኳል፣ ነገር ግን እነዚህ ፋይሎች አልተቀመጡም፦ {f}', 'The reply was saved, but these files were not: {f}': 'ምላሹ ተቀምጧል፣ ነገር ግን እነዚህ ፋይሎች አልተቀመጡም፦ {f}', 'Urgent': 'አስቸኳይ', '{n} days late': '{n} ቀን አልፏል', 'Escalated to the administrator': 'ወደ አስተዳዳሪው ተላልፏል', 'in line': 'በተራ', 'Past its date': 'ቀኑን አልፏል', 'The administrator has been told': 'አስተዳዳሪው ተነግሮታል', 'Place in the department queue': 'በክፍሉ ወረፋ ውስጥ ያለው ቦታ', 'The administrator marked this urgent. Serve it first.': 'አስተዳዳሪው አስቸኳይ አድርጎታል። መጀመሪያ ያስተናግዱት።', 'Remove urgent': 'አስቸኳይነትን አስወግድ', 'Mark urgent': 'አስቸኳይ አድርግ', 'Serve the cases ahead of this one first, or ask the administrator to mark it urgent.': 'ከዚህ በፊት ያሉትን ጉዳዮች መጀመሪያ ያስተናግዱ፣ ወይም አስተዳዳሪው አስቸኳይ እንዲያደርገው ይጠይቁ።', 'They are listed in the order they must be served: urgent first, then first come, first served.': 'መስተናገድ ባለባቸው ቅደም ተከተል ተዘርዝረዋል፦ አስቸኳይ መጀመሪያ፣ ከዚያ ቀድሞ የመጣ ቀድሞ ይስተናገዳል።', 'Sub-city': 'ክፍለ ከተማ', 'Sub-city': 'ክፍለ ከተማ', 'Not set': 'አልተገለጸም', 'Late in departments': 'በክፍሎች የዘገዩ', 'Urgent right now': 'አሁን አስቸኳይ የሆኑ', 'Late: not solved by the date': 'የዘገዩ፦ በቀኑ ያልተፈቱ', 'These issues passed their date in the department. The administrator was told automatically.': 'እነዚህ ጉዳዮች በክፍሉ ውስጥ ቀናቸውን አልፈዋል። አስተዳዳሪው በራስ-ሰር ተነግሮታል።', 'Issues by sub-city': 'ጉዳዮች በክፍለ ከተማ', 'Where the issues come from, and what kind they are.': 'ጉዳዮቹ ከየት እንደሚመጡና ምን ዓይነት እንደሆኑ።', 'Most common issue': 'በጣም የተለመደው ጉዳይ', 'Issues involving leaders and priests': 'መሪዎችንና ካህናትን የሚመለከቱ ጉዳዮች', 'Leader': 'መሪ', 'Case': 'ጉዳይ', 'In the case': 'በጉዳዩ ውስጥ', 'Reported on': 'የተመለከተበት', 'Reported': 'አመልካች', 'One church per line. After the name you can add the sub-city, separated by a comma or a tab.': 'በአንድ መስመር አንድ ቤተ ክርስቲያን። ከስሙ በኋላ ክፍለ ከተማውን በኮማ ወይም በታብ ተለይተው ማከል ይችላሉ።', 'Upload an Excel (.xlsx) or CSV file with one church per row. Use a column called “name” and a column called “subcity” (sub-city), or put the names in the first column. Churches already on the list are skipped, but get their sub-city filled in if it was empty.': 'በአንድ ረድፍ አንድ ቤተ ክርስቲያን ያለው የኤክሴል (.xlsx) ወይም CSV ፋይል ይጫኑ። “name” እና “subcity” (ክፍለ ከተማ) የሚሉ አምዶችን ይጠቀሙ ወይም ስሞቹን በመጀመሪያው አምድ ያስቀምጡ። ቀድሞ ያሉ ቤተ ክርስቲያናት ይዘለላሉ፣ ክፍለ ከተማቸው ባዶ ከነበረ ግን ይሞላል።', 'Link another case': 'ሌላ ጉዳይ አገናኝ', 'Case code, e.g. K7M-2QX': 'የጉዳይ ኮድ፣ ለምሳሌ K7M-2QX', 'Remove link': 'ግንኙነቱን አስወግድ', 'None of these people are in another case.': 'ከእነዚህ ሰዎች ውስጥ በሌላ ጉዳይ ያለ የለም።',
  'Other people involved': 'ሌሎች የተሳተፉ ሰዎች', 'No one else has been called in yet.': 'ገና ሌላ ሰው አልተጠራም።', 'Call in another person': 'ሌላ ሰው ጥራ',
  'Who are they to this case?': 'ከዚህ ጉዳይ ጋር ያላቸው ግንኙነት ምንድን ነው?', 'Called in / involved (witness, accountant, other employee…)': 'የተጠራ / የተሳተፈ (ምስክር፣ ሂሳብ ሠራተኛ፣ ሌላ ሠራተኛ…)',
  'Another person the case is about': 'ጉዳዩ የሚመለከተው ሌላ ሰው', 'Another person reporting': 'ጉዳይ የሚያቀርብ ሌላ ሰው', 'This person is': 'ይህ ሰው',
  'What are they involved in? (what they said or provided)': 'በምን ተሳትፈዋል? (የተናገሩት ወይም ያቀረቡት)', 'e.g. Cashier in 2024, handed over the cash book.': 'ለምሳሌ፦ በ2016 ገንዘብ ተቀባይ ነበሩ፤ የገንዘብ መዝገቡን አስረክበዋል።',
  'Add to case': 'ወደ ጉዳዩ ጨምር', 'Adding…': 'በመጨመር ላይ…', 'Add their paper afterwards with “Attach file” on the issue, or in Documents.': 'ወረቀታቸውን በኋላ በጉዳዩ ላይ “ፋይል አያይዝ” ወይም በሰነዶች ውስጥ ይጨምሩ።',
  'Documents': 'ሰነዶች', 'No files yet. Add the letter, scans or evidence.': 'ገና ምንም ፋይል የለም። ደብዳቤውን፣ ስካኖችን ወይም ማስረጃዎችን ይጨምሩ።', 'Uploading…': 'በመጫን ላይ…',
  'Add files (PDF, image, Word, Excel · up to 10 MB each)': 'ፋይሎችን ጨምር (PDF፣ ምስል፣ Word፣ Excel · እያንዳንዳቸው እስከ 10 MB)', 'Choose files (PDF, image, Word, Excel · up to 10 MB each)': 'ፋይሎችን ምረጥ (PDF፣ ምስል፣ Word፣ Excel · እያንዳንዳቸው እስከ 10 MB)',
  'No match for': 'ምንም አልተገኘም፦',
  // register form
  'Register a case': 'ጉዳይ ይመዝግቡ', 'Listen first, then record. A short code is created when you save.': 'መጀመሪያ ያዳምጡ፣ ከዚያ ይመዝግቡ። ሲያስቀምጡ አጭር ኮድ ይፈጠራል።',
  'Who is reporting?': 'ማን እያቀረበ ነው?', 'One employee, a group of employees asking together, or a church member who is not an employee. Add everyone who came.': 'አንድ ሠራተኛ፣ በጋራ የሚጠይቁ የሠራተኞች ቡድን፣ ወይም ሠራተኛ ያልሆነ የቤተ ክርስቲያን አባል። የመጡትን ሁሉ ይጨምሩ።',
  'Person reporting': 'ጉዳይ የሚያቀርበው ሰው', 'Add another person (group)': 'ሌላ ሰው ጨምር (ቡድን)', 'Who is it about?': 'ጉዳዩ ስለ ማን ነው?',
  'If the report is about an employee or a leader, add them here. Leave empty for a request or general matter.': 'ሪፖርቱ ስለ ሠራተኛ ወይም መሪ ከሆነ እዚህ ይጨምሩ። ለጥያቄ ወይም አጠቃላይ ጉዳይ ባዶ ይተዉት።',
  'Add an employee or leader': 'ሠራተኛ ወይም መሪ ጨምር', 'What are the issues?': 'ጉዳዮቹ ምንድን ናቸው?', 'Add each issue separately. Not sure yet? Choose “Not clear yet”.': 'እያንዳንዱን ጉዳይ ለየብቻ ይጨምሩ። ገና እርግጠኛ አይደሉም? “ገና ግልጽ ያልሆነ” ይምረጡ።',
  'Describe the cause…': 'መንስኤውን ይግለጹ…', 'Send to a department now? (optional)': 'አሁን ወደ መምሪያ ይላክ? (አማራጭ)', 'Keep with the desk for now': 'ለአሁን በጠረጴዛው ላይ ይቆይ',
  'Add another issue': 'ሌላ ጉዳይ ጨምር', 'Discussion & letter': 'ውይይት እና ደብዳቤ', 'Discussion notes ': 'የውይይት ማስታወሻ', 'What was discussed and agreed…': 'የተወያዩበትና የተስማሙበት…',
  'A letter has been issued': 'ደብዳቤ ተሰጥቷል', 'Save case and get code': 'ጉዳዩን አስቀምጥና ኮድ ውሰድ', 'Documents ': 'ሰነዶች', 'Attach the letter, scans or evidence. They are saved with the case.': 'ደብዳቤውን፣ ስካኖችን ወይም ማስረጃዎችን ያያይዙ። ከጉዳዩ ጋር ይቀመጣሉ።',
  'Use these details': 'እነዚህን ዝርዝሮች ተጠቀም', 'Already on record:': 'ቀድሞ በመዝገብ ላይ አለ፦', 'Add the church list first →': 'መጀመሪያ የአብያተ ክርስቲያናት ዝርዝር ይጨምሩ →',
  'Ask an administrator to add the church list.': 'አስተዳዳሪው የአብያተ ክርስቲያናት ዝርዝር እንዲጨምር ይጠይቁ።',
  // queue / inbox
  'People who were asked to come back. Mark them “Arrived” when they reach the door.': 'እንዲመለሱ የተጠየቁ ሰዎች። በር ላይ ሲደርሱ “መጥተዋል” ብለው ምልክት ያድርጉ።', 'Filter this list by name, church or code…': 'ዝርዝሩን በስም፣ በቤተ ክርስቲያን ወይም በኮድ አጣራ…',
  'Nobody is expected back right now.': 'አሁን የሚጠበቅ ሰው የለም።', 'Overdue': 'ጊዜው ያለፈበት', 'Should have come already': 'አስቀድመው መምጣት ነበረባቸው', 'Today': 'ዛሬ', 'Expected at the door today': 'ዛሬ በበር የሚጠበቁ',
  'Tomorrow': 'ነገ', 'This week': 'በዚህ ሳምንት', 'Later': 'ቆይቶ', 'Arrived': 'መጥተዋል', 'Waiting': 'በመጠበቅ ላይ', 'Department inbox ': 'የመምሪያ ገቢ ጉዳዮች',
  'Nothing is waiting. Great work!': 'የሚጠብቅ ነገር የለም። መልካም ሥራ!', 'Nothing resolved yet.': 'ገና ምንም አልተፈታም።', 'Resolve': 'ፍታ', 'No detail written.': 'ዝርዝር አልተጻፈም።',
  'Resolved. The person who registered the case and the admin have been notified.': 'ተፈቷል። ጉዳዩን የመዘገበው ሰውና አስተዳዳሪው ተነግሯቸዋል።',
  // notifications / account
  'News about the cases you registered or the issues sent to your department.': 'ስለመዘገቧቸው ጉዳዮች ወይም ለመምሪያዎ ስለተላኩ ጉዳዮች የሚገኙ ዜናዎች።', 'Mark all read': 'ሁሉንም እንደተነበበ ምልክት አድርግ', 'Mark all as read': 'ሁሉንም እንደተነበበ ምልክት አድርግ',
  'See all notifications →': 'ሁሉንም ማሳወቂያዎች ይመልከቱ →', 'You are all caught up.': 'ሁሉንም ጨርሰዋል።', 'You are all caught up. ': 'ሁሉንም ጨርሰዋል። ', 'No notifications yet.': 'ገና ምንም ማሳወቂያ የለም።',
  'Your sign-in details.': 'የመግቢያ ዝርዝሮችዎ።', 'Profile': 'መገለጫ', 'Change password': 'የይለፍ ቃል ቀይር', 'Current password': 'የአሁኑ የይለፍ ቃል', 'New password (at least 8 characters)': 'አዲስ የይለፍ ቃል (ቢያንስ 8 ቁምፊዎች)',
  'New password again': 'አዲሱን የይለፍ ቃል እንደገና ያስገቡ', 'Password changed': 'የይለፍ ቃል ተቀይሯል', 'The two new passwords do not match.': 'ሁለቱ አዲስ የይለፍ ቃሎች አይዛመዱም።',
  // search
  'Search a name, church or case code…': 'ስም፣ ቤተ ክርስቲያን ወይም የጉዳይ ኮድ ይፈልጉ…', 'Keep typing…': 'መጻፍዎን ይቀጥሉ…', 'Searching…': 'በመፈለግ ላይ…',
  // users / departments / churches
  'Add staff and choose what each person can do. Department staff only see the issues sent to their own department.': 'ሠራተኞችን ይጨምሩ እና እያንዳንዱ ሰው ምን ማድረግ እንደሚችል ይምረጡ። የመምሪያ ሠራተኞች ለራሳቸው መምሪያ የተላኩ ጉዳዮችን ብቻ ያያሉ።',
  'Add user': 'ተጠቃሚ ጨምር', 'Choose the department…': 'መምሪያውን ይምረጡ…', 'Search by name or username…': 'በስም ወይም በተጠቃሚ ስም ፈልግ…', 'All roles': 'ሁሉም ሚናዎች', 'Edit name': 'ስም አስተካክል', 'Reset password': 'የይለፍ ቃል ዳግም አስጀምር',
  'Deactivate': 'አቦዝን', 'Activate': 'አንቃ', 'No users match.': 'የሚመሳሰል ተጠቃሚ የለም።', 'User added': 'ተጠቃሚ ተጨምሯል',
  'The offices that receive issues (HR, Finance, Legal…). Add, rename or switch them off. Staff accounts are linked to a department in': 'ጉዳዮችን የሚቀበሉ ቢሮዎች (የሰው ሀብት፣ ፋይናንስ፣ ሕግ…)። ይጨምሩ፣ ስም ይቀይሩ ወይም ያጥፏቸው። የሠራተኛ መለያዎች ከመምሪያ ጋር የሚያያዙት በ',
  'Department name': 'የመምሪያ ስም', 'Normally handles': 'በተለምዶ የሚያስተናግደው', 'Add department': 'መምሪያ ጨምር', 'Switch off': 'አጥፋ', 'Switch on': 'አብራ', 'No departments yet.': 'ገና ምንም መምሪያ የለም።', 'Department added': 'መምሪያ ተጨምሯል',
  'Church name': 'የቤተ ክርስቲያን ስም', 'Add church': 'ቤተ ክርስቲያን ጨምር', 'Add one church': 'አንድ ቤተ ክርስቲያን ጨምር', 'Paste many at once': 'ብዙዎችን በአንድ ጊዜ ለጥፍ', 'Add all': 'ሁሉንም ጨምር', 'Search churches…': 'አብያተ ክርስቲያናትን ፈልግ…',
  'One church name per line. Names already on the list are skipped.': 'በአንድ መስመር አንድ የቤተ ክርስቲያን ስም። ቀድሞ በዝርዝሩ ላይ ያሉ ስሞች ይዘለላሉ።', 'Church one\nChurch two\nChurch three': 'የመጀመሪያ ቤተ ክርስቲያን\nሁለተኛ ቤተ ክርስቲያን\nሦስተኛ ቤተ ክርስቲያን',
  // backend messages
  'Edit details': 'ዝርዝር አስተካክል', 'Details': 'ዝርዝር', 'Email': 'ኢሜይል', 'Email (optional)': 'ኢሜይል (አማራጭ)', 'Job title': 'የሥራ መደብ', 'Job title (optional)': 'የሥራ መደብ (አማራጭ)', 'Phone': 'ስልክ',
  'Your details and sign-in.': 'ዝርዝርዎ እና የመግቢያ መረጃዎ።', 'Your username, role and department are set by the administrator.': 'የተጠቃሚ ስምዎ፣ ሚናዎ እና መምሪያዎ በአስተዳዳሪው ይወሰናሉ።', 'e.g. Finance officer': 'ለምሳሌ፦ የፋይናንስ ባለሙያ',
  'e.g. Salary difference paid on 12 Nov.': 'ለምሳሌ፦ የደመወዝ ልዩነት በኅዳር 12 ተከፍሏል።', 'Save profile': 'መገለጫ አስቀምጥ', 'Profile saved': 'መገለጫ ተቀምጧል', 'switched off': 'ጠፍቷል',
  'Sees only cases they registered or were added to': 'የሚያየው የመዘገባቸውን ወይም የተጨመረባቸውን ጉዳዮች ብቻ ነው', 'Can see every case': 'ሁሉንም ጉዳዮች ማየት ይችላል', 'Can see every case (otherwise only cases they registered or are added to)': 'ሁሉንም ጉዳዮች ማየት ይችላል (አለበለዚያ የመዘገቧቸውን ወይም የተጨመሩባቸውን ጉዳዮች ብቻ)',
  'Who can open this case': 'ይህንን ጉዳይ ማን መክፈት ይችላል', 'Nobody else has been added.': 'ሌላ ማንም አልተጨመረም።', 'Add a person…': 'ሰው ጨምር…', 'Give access': 'መዳረሻ ስጥ', 'You do not have access to this case. Ask the administrator to add you to it.': 'ወደዚህ ጉዳይ መዳረሻ የለዎትም። አስተዳዳሪው እንዲጨምርዎት ይጠይቁ።',
  'You only see cases you registered, cases you were added to, or issues sent to your department.': 'የሚያዩት የመዘገቧቸውን፣ የተጨመሩባቸውን ወይም ለመምሪያዎ የተላኩ ጉዳዮችን ብቻ ነው።',
  'You can now open this case.': 'አሁን ይህንን ጉዳይ መክፈት ይችላሉ።', 
  'Case registered': 'ጉዳዩ ተመዝግቧል', 'Person came back to the door': 'ሰውየው በር ላይ ተመልሰው መጥተዋል', 'Letter issued ': 'ደብዳቤ ተሰጥቷል', 'Letter marked as not issued': 'ደብዳቤው እንዳልተሰጠ ምልክት ተደርጓል',
  'Needs your acknowledgment': 'የእርስዎን ማረጋገጫ ይፈልጋል', 'No case has that code. Please check it and try again.': 'ይህ ኮድ ያለው ጉዳይ የለም። እባክዎ ያረጋግጡ እና እንደገና ይሞክሩ።',
  'Your current password is not correct': 'የአሁኑ የይለፍ ቃልዎ ትክክል አይደለም', 'That username is already taken': 'ይህ የተጠቃሚ ስም ተይዟል', 'That issue is already resolved': 'ይህ ጉዳይ አስቀድሞ ተፈቷል',
  'This case is not assigned to your department': 'ይህ ጉዳይ ለመምሪያዎ አልተመደበም', 'Please write a note': 'እባክዎ ማስታወሻ ይጻፉ', 'A department with that name already exists': 'ይህ ስም ያለው መምሪያ አስቀድሞ አለ',
  'Please choose a file': 'እባክዎ ፋይል ይምረጡ', 'That file is too large (the limit is 10 MB)': 'ፋይሉ በጣም ትልቅ ነው (ገደቡ 10 MB ነው)', 'That file type is not allowed. Use PDF, image, Word, Excel or text files.': 'ይህ የፋይል ዓይነት አይፈቀድም። PDF፣ ምስል፣ Word፣ Excel ወይም የጽሑፍ ፋይሎችን ይጠቀሙ።',
  'Case not found': 'ጉዳዩ አልተገኘም', 'File not found': 'ፋይሉ አልተገኘም', 'You can’t deactivate or demote your own account': 'የራስዎን መለያ ማቦዘን ወይም ደረጃ መቀነስ አይችሉም',
  'Staff & payroll': 'ሠራተኞችና ደመወዝ', 'Who works in each church, in what position, and what the church costs every month. Only you can see salaries.': 'በእያንዳንዱ ቤተ ክርስቲያን ማን በምን ኃላፊነት እንደሚሠራና ቤተ ክርስቲያኑ በየወሩ ምን ያህል እንደሚያስወጣ። ደመወዝን እርስዎ ብቻ ያያሉ።', 'Employees on staff': 'በሥራ ላይ ያሉ ሠራተኞች', 'Leaders and priests': 'መሪዎችና ካህናት', 'Monthly payroll (birr)': 'ወርሃዊ ደመወዝ (ብር)', 'Without a salary on record': 'ደመወዝ ያልተመዘገበላቸው', 'By sub-city': 'በክፍለ ከተማ', 'Monthly salary (birr)': 'ወርሃዊ ደመወዝ (ብር)', 'Monthly salary': 'ወርሃዊ ደመወዝ', 'birr': 'ብር', 'No position': 'ኃላፊነት የለም', 'No staff registered for this church yet.': 'ለዚህ ቤተ ክርስቲያን ገና ሠራተኛ አልተመዘገበም።', 'Name': 'ስም', 'Position': 'ኃላፊነት', 'Sort by': 'ደርድር በ', 'Highest payroll': 'ከፍተኛ ደመወዝ', 'Most employees': 'ብዙ ሠራተኛ', '{n} without salary': '{n} ደመወዝ የሌላቸው', 'Reported the case': 'ጉዳዩን ያመለከተ', 'Reported on': 'የተመለከተበት', 'Reported and reported on': 'አመልካችም ተመልካችም', 'Court': 'ፍርድ ቤት', '{n} more cases you do not have access to.': 'ሌሎች {n} ጉዳዮች መዳረሻ የለዎትም።',
    'Identity, position and contact': 'ማንነት፣ ኃላፊነትና አድራሻ', 'Places served': 'ያገለገለባቸው ቦታዎች', 'Add to the list': 'ወደ ዝርዝሩ ጨምር', 'Back': 'ተመለስ',
  'The church and position you entered in step 1 are recorded as the current place of service. Add the places served before, and any other role held now, here. The same church can be added again with a different position.': 'በደረጃ 1 የጻፉት ቤተ ክርስቲያንና ኃላፊነት እንደ አሁኑ የአገልግሎት ቦታ ይመዘገባል። ከዚህ በፊት ያገለገለባቸውን ቦታዎችና አሁን ያሉትን ሌሎች ኃላፊነቶች እዚህ ይጨምሩ። አንድ ቤተ ክርስቲያን በሌላ ኃላፊነት እንደገና ሊጨመር ይችላል።', 'These were not saved: {f}': 'እነዚህ አልተቀመጡም፦ {f}',
    'Type an employee ID when registering a case to bring back all their details.': 'ጉዳይ ሲመዘግቡ የሠራተኛ መታወቂያ ቁጥር ይጻፉ፤ ሙሉ ዝርዝራቸው ይመጣል።', 'person on the list': 'ሰው በዝርዝሩ', 'people on the list': 'ሰዎች በዝርዝሩ', 'Employee': 'ሠራተኛ', 'No employee ID': 'የሠራተኛ መታወቂያ የለም', 'Showing {a}–{b} of {c}': '{c} ውስጥ {a}–{b} ይታያሉ', 'Search by name, ID number, mother’s name, phone or profession…': 'በስም፣ በመታወቂያ ቁጥር፣ በእናት ስም፣ በስልክ ወይም በሙያ ፈልግ…', 'All churches': 'ሁሉም አብያተ ክርስቲያናት', 'No employees match.': 'የሚስማማ ሠራተኛ የለም።', 'Register employee': 'ሠራተኛ መዝግብ', 'Import list': 'ዝርዝር አስገባ',
    'Totals': 'ድምር', 'More numbers': 'ተጨማሪ ቁጥሮች', 'issues sent, not yet resolved': 'የተላኩ፣ ገና ያልተፈቱ ጉዳዮች', 'not employees': 'ሠራተኞች አይደሉም', 'employees in 2+ cases': 'በ2+ ጉዳይ ያሉ ሠራተኞች',
    'Map': 'ካርታ', 'Open in Google Maps': 'በGoogle Maps ክፈት', 'Directions': 'አቅጣጫ', 'Details': 'ዝርዝር', 'Address': 'አድራሻ', 'Patron saint': 'ጠበቃ ቅዱስ', 'Established': 'የተመሠረተበት', 'year': 'ዓ.ም.', 'Land area': 'የቦታ ስፋት', 'Carta number': 'የካርታ ቁጥር', 'Carta (land title)': 'ካርታ (የይዞታ ማረጋገጫ)', 'Map or plan': 'ካርታ ወይም ፕላን', 'Letter': 'ደብዳቤ', 'Photo': 'ፎቶ', 'Other': 'ሌላ', 'Type': 'ዓይነት', 'carta, maps, letters': 'ካርታ፣ ካርታዎች፣ ደብዳቤዎች', 'Documents': 'ሰነዶች',
  'Edit details and location': 'ዝርዝርና ቦታ አስተካክል', 'Location on the map': 'በካርታ ላይ ያለው ቦታ', 'Paste a Google Maps link or “latitude, longitude”': 'የGoogle Maps ሊንክ ወይም “ኬክሮስ፣ ኬንትሮስ” ይለጥፉ', 'Latitude': 'ኬክሮስ', 'Longitude': 'ኬንትሮስ', 'Use my current location': 'አሁን ያለሁበትን ቦታ ተጠቀም', 'Remove location': 'ቦታውን አስወግድ', 'No location yet.': 'ገና ቦታ አልተመዘገበም።', 'Add the location': 'ቦታውን ጨምር', 'Leaders and staff': 'መሪዎችና ሠራተኞች', 'Carta on file': 'ካርታ ተቀምጧል', 'No carta on file': 'ካርታ አልተቀመጠም', 'since {y}': 'ከ{y} ጀምሮ', 'Sub-city not set': 'ክፍለ ከተማ አልተገለጸም', 'Has a location on the map': 'በካርታ ላይ ቦታ አለው', 'This browser cannot give your location.': 'ይህ ብሮውዘር ቦታዎን መስጠት አይችልም።', 'Could not get your location. Allow location access, or paste a map link instead.': 'ቦታዎን ማግኘት አልተቻለም። የቦታ መዳረሻ ይፍቀዱ ወይም የካርታ ሊንክ ይለጥፉ።',
    'Sub-city': 'ክፍለ ከተማ', 'Sub-cities': 'ክፍለ ከተሞች', 'Sub-cities in use': 'ጥቅም ላይ ያሉ ክፍለ ከተሞች', 'Without a sub-city': 'ክፍለ ከተማ የሌላቸው', 'All sub-cities': 'ሁሉም ክፍለ ከተሞች', 'Import': 'አስገባ', 'Add church': 'ቤተ ክርስቲያን ጨምር', 'One church': 'አንድ ቤተ ክርስቲያን', 'From a file': 'ከፋይል', 'Paste a list': 'ዝርዝር ለጥፍ', 'Close': 'ዝጋ', 'Church name': 'የቤተ ክርስቲያን ስም', 'Save church': 'ቤተ ክርስቲያን አስቀምጥ', 'Add all': 'ሁሉንም ጨምር', 'Search churches…': 'ቤተ ክርስቲያን ፈልግ…', 'No match.': 'የሚስማማ የለም።', 'The list is empty. Add the first church.': 'ዝርዝሩ ባዶ ነው። የመጀመሪያውን ቤተ ክርስቲያን ይጨምሩ።', 'Church added ': 'ቤተ ክርስቲያን ተጨምሯል ', 'These appear when registering a case.': 'ጉዳይ ሲመዘገብ እነዚህ ይታያሉ።', 'Added {a}, filled in the sub-city of {b}, skipped {c} that were already there.': '{a} ተጨምሯል፣ የ{b} ክፍለ ከተማ ተሞልቷል፣ ቀድሞ የነበሩ {c} ተዘልለዋል።', 'Churches': 'አብያተ ክርስቲያናት',
    'A case code is created when you save. You can print the receipt right after.': 'ሲያስቀምጡ የጉዳይ ኮድ ይፈጠራል። ወዲያውኑ ደረሰኙን ማተም ይችላሉ።',
  'Save case': 'ጉዳዩን አስቀምጥ',
  'HR management': 'የሰው ሀብት አስተዳደር',
  'Everyone who serves in the diocese: who they are, where they serve, what they are paid and what cases they are part of.': 'በሀገረ ስብከቱ የሚያገለግሉ ሁሉ፦ ማን እንደሆኑ፣ የት እንደሚያገለግሉ፣ ደመወዛቸውና የተካተቱባቸው ጉዳዮች።',
  'Directory and profiles': 'ዝርዝርና መገለጫዎች',
  'By church and sub-city': 'በአብያተ ክርስቲያናትና በክፍለ ከተማ',
  'Facilities': 'መገልገያዎች',
  'hall, school, clinic, cemetery…': 'አዳራሽ፣ ትምህርት ቤት፣ ክሊኒክ፣ መቃብር…',
  'No facilities recorded yet.': 'እስካሁን የተመዘገበ መገልገያ የለም።',
  'Add a facility': 'መገልገያ ጨምር',
  'Remove this facility?': 'ይህ መገልገያ ይወገድ?',
  'Name (optional)': 'ስም (አማራጭ)',
  'Capacity (people)': 'የሚይዘው ሰው ብዛት',
  '{n} people': '{n} ሰዎች',
  'Condition': 'ሁኔታ',
  'Good': 'ጥሩ',
  'Fair': 'መካከለኛ',
  'Needs repair': 'ጥገና ይፈልጋል',
  'Hall': 'አዳራሽ',
  'School': 'ትምህርት ቤት',
  'Clinic': 'ክሊኒክ',
  'Library': 'ቤተ መጻሕፍት',
  'Cemetery': 'መቃብር',
  'Guest house': 'የእንግዳ ማረፊያ',
  'Holy water (tsebel)': 'ጸበል',
  'Rental property': 'የኪራይ ቤት',
  'Parking': 'የመኪና ማቆሚያ',
  'Sub-city office': 'የክፍለ ከተማ ጽ/ቤት',
  'Submit a case': 'ጉዳይ አስገባ',
  'My cases': 'የእኔ ጉዳዮች',
  'Submit for review': 'ለግምገማ አስገባ',
  'Awaiting review': 'ግምገማ በመጠበቅ ላይ',
  'Accepted': 'ተቀብሏል',
  'Returned': 'ተመልሷል',
  'Case submitted.': 'ጉዳዩ ገብቷል።',
  'The diocese will review it. Keep this code to follow it.': 'ሀገረ ስብከቱ ይገመግመዋል። ለመከታተል ይህን ኮድ ያስቀምጡ።',
  'Cases from {x} are sent to the diocese for review. You will be told when it is accepted or returned.': 'ከ{x} የሚገቡ ጉዳዮች ለሀገረ ስብከቱ ለግምገማ ይላካሉ። ሲቀበሉት ወይም ሲመልሱት ይነገርዎታል።',
  'You can choose churches of {x} only.': 'የ{x} አብያተ ክርስቲያናትን ብቻ መምረጥ ይችላሉ።',
  'The diocese reviews your case before it moves on.': 'ጉዳይዎ ወደ ቀጣይ ደረጃ ከመሄዱ በፊት ሀገረ ስብከቱ ይገመግመዋል።',
  'You have not submitted a case yet.': 'እስካሁን ምንም ጉዳይ አላስገቡም።',
  'Returned to the sub-city': 'ወደ ክፍለ ከተማው ተመልሷል',
  'Waiting for review': 'ግምገማ በመጠበቅ ላይ',
  'A sub-city sent this case. Nothing can be sent to a department until you accept it.': 'ይህን ጉዳይ ክፍለ ከተማ ልኳል። እስኪቀበሉት ድረስ ወደ ክፍል ሊላክ አይችልም።',
  'The diocese has not reviewed this case yet. You will be told when it is accepted or returned.': 'ሀገረ ስብከቱ ይህን ጉዳይ እስካሁን አልገመገመም። ሲቀበሉት ወይም ሲመልሱት ይነገርዎታል።',
  'Accept case': 'ጉዳዩን ተቀበል',
  'Return to sub-city': 'ወደ ክፍለ ከተማ መልስ',
  'Why is it returned? The sub-city will read this.': 'ለምን ተመለሰ? ክፍለ ከተማው ይህን ያነባል።',
  'Return case': 'ጉዳዩን መልስ',
  'Choose the sub-city…': 'ክፍለ ከተማ ይምረጡ…',
  'This account can submit and follow cases for churches of this sub-city only.': 'ይህ መለያ የዚህን ክፍለ ከተማ አብያተ ክርስቲያናት ጉዳዮች ብቻ ማስገባትና መከታተል ይችላል።',
  'Show password': 'የይለፍ ቃል አሳይ',
  'Hide password': 'የይለፍ ቃል ደብቅ',
  'Appointments': 'ቀጠሮዎች', 'Appointment day': 'የቀጠሮ ቀን', 'Closed': 'ዝግ', 'Full': 'ሞልቷል', '{n} spots left': '{n} ቦታ ቀርቷል', 'A numbered spot on this day is given when you save.': 'ሲያስቀምጡ በዚህ ቀን ቁጥር ያለው ቦታ ይሰጣል።', 'There are no free appointment spots in the next 4 weeks. Ask the administrator to add more spots.': 'በሚቀጥሉት 4 ሳምንታት ነፃ የቀጠሮ ቦታ የለም። አስተዳዳሪውን ተጨማሪ ቦታ እንዲጨምር ይጠይቁ።', 'People who were given an appointment. Mark them “Arrived” when they reach the door.': 'ቀጠሮ የተሰጣቸው ሰዎች። በሩ ላይ ሲደርሱ “መጥቷል” ብለው ያመልክቱ።', 'There are no appointments right now.': 'አሁን ምንም ቀጠሮ የለም።', 'Spot number': 'የቦታ ቁጥር', 'Sebeka Gubaye number': 'የሰበካ ጉባኤ ቁጥር', 'Number on the Sebeka Gubaye card': 'በሰበካ ጉባኤ ካርድ ላይ ያለ ቁጥር', 'Asked for people who are not employees.': 'ሠራተኛ ላልሆኑ ሰዎች ይጠየቃል።', '{x}: please enter the Sebeka Gubaye number.': '{x}፦ እባክዎ የሰበካ ጉባኤ ቁጥር ያስገቡ።', '{x}: please enter the Employee ID.': '{x}፦ እባክዎ የሠራተኛ መታወቂያ ቁጥር ያስገቡ።', 'Text message sent.': 'የጽሑፍ መልእክት ተልኳል።', 'The last text could not be sent.': 'የመጨረሻው የጽሑፍ መልእክት መላክ አልተቻለም።', 'Text prepared (SMS sending is not switched on yet).': 'መልእክቱ ተዘጋጅቷል (የSMS መላክ ገና አልተከፈተም)።', 'Case number sent by text.': 'የጉዳይ ቁጥሩ በጽሑፍ መልእክት ተልኳል።', 'No text message sent yet.': 'ገና የጽሑፍ መልእክት አልተላከም።', 'Send the text again': 'መልእክቱን እንደገና ላክ', 'Appointments and text messages': 'ቀጠሮዎችና የጽሑፍ መልእክቶች', 'Each day has a fixed number of spots. When they are all taken, nobody else can be booked on that day.': 'እያንዳንዱ ቀን የተወሰነ የቦታ ብዛት አለው። ሁሉም ሲያልቅ በዚያ ቀን ሌላ ሰው መመዝገብ አይቻልም።', 'Spots per day': 'በቀን የቦታ ብዛት', 'Days we give appointments': 'ቀጠሮ የምንሰጥባቸው ቀናት', 'Language of the text message': 'የመልእክቱ ቋንቋ', 'Amharic and English': 'አማርኛና እንግሊዝኛ', 'Amharic only': 'አማርኛ ብቻ', 'English only': 'እንግሊዝኛ ብቻ', 'Text messages are sent through the SMS provider.': 'መልእክቶች በSMS አቅራቢው በኩል ይላካሉ።', 'Text messages are not sent yet: they are only written to the server log. Ask the developer to switch on the SMS provider (Ethio Telecom) in the server settings.': 'መልእክቶች ገና አይላኩም፤ በአገልጋዩ መዝገብ ብቻ ይጻፋሉ። ገንቢውን በአገልጋዩ ቅንብር የSMS አቅራቢውን (ኢትዮ ቴሌኮም) እንዲከፍት ይጠይቁ።', 'Mon': 'ሰኞ', 'Tue': 'ማክሰኞ', 'Wed': 'ረቡዕ', 'Thu': 'ሐሙስ', 'Fri': 'ዓርብ', 'Sat': 'ቅዳሜ', 'Sun': 'እሑድ',
  'Investigation committee': 'የማጣራት ኮሚቴ', 'Some cases need a small team to look into them. The team writes what it found here, and the administrator is told.': 'አንዳንድ ጉዳዮች ትንሽ ቡድን እንዲያጣራቸው ይፈልጋሉ። ቡድኑ ያገኘውን እዚህ ይጽፋል፤ አስተዳዳሪውም ይነገረዋል።', 'No committee has been asked yet.': 'ገና ኮሚቴ አልተጠየቀም።', 'Waiting for the report': 'ሪፖርት በመጠበቅ ላይ', 'Report received': 'ሪፖርት ደርሷል', 'Closed': 'ተዘግቷል', 'Asked {when} by @{who}': '{when} በ@{who} ተጠይቋል', 'Report goes to {x}': 'ሪፖርቱ ወደ {x} ይሄዳል', 'What the committee found': 'ኮሚቴው ያገኘው', 'Write the report again': 'ሪፖርቱን እንደገና ጻፍ', 'Send the committee report': 'የኮሚቴውን ሪፖርት ላክ', 'Close this investigation': 'ይህን ማጣራት ዝጋ', 'What did the committee find, and what do they suggest?': 'ኮሚቴው ምን አገኘ? ምንስ ይመክራል?', 'Send report': 'ሪፖርት ላክ', 'Ask a committee to look into this': 'ኮሚቴ ይህን እንዲያጣራ ጠይቅ', 'What should the committee look into?': 'ኮሚቴው ምን ያጣራ?', 'Committee members (names)': 'የኮሚቴ አባላት (ስሞች)', 'Who receives the report in the app?': 'ሪፖርቱን በመተግበሪያው ማን ይቀበላል?', 'Nobody in particular': 'የተለየ ሰው የለም', 'About which issue? (optional)': 'ስለየትኛው ጉዳይ? (አማራጭ)', 'The whole case': 'ሙሉው ጉዳይ', 'Send to the committee': 'ለኮሚቴው ላክ', 'Sub-city': 'ክፍለ ከተማ', 'Send the case to a sub-city to be handled there. The sub-city sends its solution back to the diocese.': 'ጉዳዩን እዚያው እንዲታይ ወደ ክፍለ ከተማ ይላኩ። ክፍለ ከተማው መፍትሔውን ወደ ሀገረ ስብከቱ ይመልሳል።', 'The diocese sent this case to your sub-city. Write what you did or decided and send it back.': 'ሀገረ ስብከቱ ይህን ጉዳይ ወደ ክፍለ ከተማዎ ልኳል። ያደረጉትን ወይም የወሰኑትን ጽፈው ይመልሱ።', 'Not sent to a sub-city.': 'ወደ ክፍለ ከተማ አልተላከም።', 'Waiting for {x}': '{x}ን በመጠበቅ ላይ', 'Solution from {x}': 'ከ{x} የመጣ መፍትሔ', 'Sent {when} by @{who}': '{when} በ@{who} ተልኳል', 'Solution': 'መፍትሔ', 'Change the solution': 'መፍትሔውን ቀይር', 'Send the solution': 'መፍትሔውን ላክ', 'What was done or decided?': 'ምን ተደረገ ወይም ተወሰነ?', 'Send to the diocese': 'ለሀገረ ስብከቱ ላክ', 'Send to a sub-city': 'ወደ ክፍለ ከተማ ላክ', 'Which sub-city?': 'የትኛው ክፍለ ከተማ?', 'What should the sub-city do?': 'ክፍለ ከተማው ምን ያድርግ?', 'Send to the sub-city': 'ለክፍለ ከተማው ላክ', 'Close this? The solution is kept on the case.': 'ይዘጋ? መፍትሔው በጉዳዩ ላይ ይቆያል።', 'Close': 'ዝጋ', 'With Sera Askiyajie': 'በሰራ አስኪያጅ ዘንድ', 'With Papas for the final decision': 'ለመጨረሻ ውሳኔ በፓፓስ ዘንድ', 'With Papas': 'በፓፓስ ዘንድ', 'Set aside': 'ለጊዜው ተቀምጧል', 'Set aside. Waiting for: {x}': 'ለጊዜው ተቀምጧል። የሚጠብቀው፦ {x}', 'The cases behind it can be served meanwhile.': 'ከኋላው ያሉት ጉዳዮች በዚህ ጊዜ ሊስተናገዱ ይችላሉ።', 'Give the final decision': 'የመጨረሻውን ውሳኔ ስጥ', 'Mark as finished': 'እንደ ተጠናቀቀ ምልክት አድርግ', 'Set aside for now': 'ለጊዜው አስቀምጥ', 'Put back in line': 'ወደ ተራው መልስ', 'Pass up to Papas': 'ወደ ፓፓስ አሳልፍ', 'Pass up to Sera Askiyajie': 'ወደ ሰራ አስኪያጅ አሳልፍ', 'What is it waiting for?': 'ምን እየጠበቀ ነው?', 'e.g. papers from the church, a meeting with the priest': 'ለምሳሌ ከቤተ ክርስቲያን ወረቀት፣ ከካህኑ ጋር ስብሰባ', 'A long case should not keep simple cases waiting. Set it aside and serve the next one. It keeps its place and can be put back in line.': 'ረጅም ጉዳይ ቀላል ጉዳዮችን ማስጠበቅ የለበትም። ለጊዜው ያስቀምጡትና ቀጣዩን ያስተናግዱ። ቦታውን ይዞ ይቆያል፤ ወደ ተራው መመለስ ይቻላል።', 'Why does Papas need to decide this?': 'ፓፓስ ይህን ለምን መወሰን አለበት?', 'Why does Sera Askiyajie need to see this?': 'ሰራ አስኪያጅ ይህን ለምን ማየት አለበት?', 'Pass it up': 'አሳልፍ', 'The department can no longer close it. You will see it again when it is decided.': 'ክፍሉ ከእንግዲህ መዝጋት አይችልም። ሲወሰን እንደገና ያዩታል።', 'What is your decision?': 'ውሳኔዎ ምንድን ነው?', 'Save the decision': 'ውሳኔውን አስቀምጥ', 'Confirm finished': 'መጠናቀቁን አረጋግጥ', 'Charity request': 'የበጎ አድራጎት ጥያቄ', 'Charity': 'በጎ አድራጎት', 'Charity requests': 'የበጎ አድራጎት ጥያቄዎች', 'Issues': 'ጉዳዮች', 'All kinds': 'ሁሉም ዓይነት', 'This is a request for help, not an issue. Decide whether and how the church helps, and write it when you finish.': 'ይህ የእርዳታ ጥያቄ እንጂ ችግር አይደለም። ቤተ ክርስቲያኗ መርዳት አለመርዳቷን እና እንዴት እንደምትረዳ ወስነው ሲጨርሱ ይጻፉ።', 'Already solved by the sub-city': 'በክፍለ ከተማው ቀድሞ ተፈቷል', 'Shared with the diocese for your information.': 'ለመረጃዎ ለሀገረ ስብከቱ ተጋርቷል።', 'What kind of case is it?': 'ይህ ምን ዓይነት ጉዳይ ነው?', 'A problem to solve': 'የሚፈታ ችግር', 'A complaint, a dispute or a matter that needs a decision.': 'ቅሬታ፣ ክርክር ወይም ውሳኔ የሚያስፈልገው ጉዳይ።', 'A charity request': 'የበጎ አድራጎት ጥያቄ', 'Someone asks the church for help. It is not an issue.': 'አንድ ሰው ቤተ ክርስቲያንን እርዳታ ይጠይቃል። ችግር አይደለም።', 'What help is needed?': 'ምን እርዳታ ያስፈልጋል?', 'Write what the person needs and why. The desk decides how the church can help.': 'ሰውየው ምን እንደሚያስፈልገውና ለምን እንደሆነ ይጻፉ። ቤተ ክርስቲያኗ እንዴት መርዳት እንደምትችል ጠረጴዛው ይወስናል።', 'What help does the person need?': 'ሰውየው ምን እርዳታ ይፈልጋል?', 'Please write what help is needed.': 'እባክዎ የሚያስፈልገውን እርዳታ ይጻፉ።', 'We already solved this at the sub-city': 'ይህን በክፍለ ከተማ ቀድመን ፈትተናል', 'What did the sub-city do?': 'ክፍለ ከተማው ምን አደረገ?', 'The case is shared with the diocese with your solution, so the head diocese knows.': 'ጉዳዩ ከመፍትሔዎ ጋር ለሀገረ ስብከቱ ይጋራል።', 'Please write what the sub-city did to solve it.': 'እባክዎ ክፍለ ከተማው እንዴት እንደፈታው ይጻፉ።', 'Waiting for your final decision': 'የመጨረሻ ውሳኔዎን የሚጠብቁ', 'Passed up to you': 'ወደ እርስዎ የተላለፉ', 'Issues a department could not finish. You can see everything below you and give the decision.': 'ክፍል ሊጨርሳቸው ያልቻላቸው ጉዳዮች። ከእርስዎ በታች ያለውን ሁሉ ማየትና ውሳኔ መስጠት ይችላሉ።', 'Issues sent to {x}. Finishing one tells the desk straight away.': 'ወደ {x} የተላኩ ጉዳዮች። አንዱን ሲጨርሱ ጠረጴዛው ወዲያውኑ ይነገረዋል።', 'Finished': 'የተጠናቀቁ', 'Nothing is waiting. Great work!': 'ምንም የሚጠብቅ የለም። ጥሩ ሥራ!', 'Nothing finished yet.': 'ገና ምንም አልተጠናቀቀም።', 'Done. The person who registered the case and the admin have been told. ': 'ተጠናቀቀ። ጉዳዩን የመዘገበው ሰውና አስተዳዳሪው ተነግሯቸዋል። ', 'Set aside. The next case can be served now.': 'ተቀምጧል። ቀጣዩ ጉዳይ አሁን ሊስተናገድ ይችላል።', 'Passed up. You will be told when it is decided.': 'ተላልፏል። ሲወሰን ይነገርዎታል።', 'Why does it need a higher decision?': 'ከፍ ያለ ውሳኔ ለምን ያስፈልገዋል?', 'Please finish the cases ahead of this one first. If one of them must wait, set it aside. Or ask the administrator to mark this one urgent.': 'እባክዎ ከዚህ በፊት ያሉትን ጉዳዮች መጀመሪያ ይጨርሱ። አንዱ መጠበቅ ካለበት ለጊዜው ያስቀምጡት። ወይም አስተዳዳሪው ይህን አስቸኳይ እንዲያደርገው ይጠይቁ።',
  'From sub-cities': 'ከክፍለ ከተማ የመጡ', 'Cases, solutions and news sent by the sub-city offices. They come only to you.': 'ከክፍለ ከተማ ጽ/ቤቶች የተላኩ ጉዳዮች፣ መፍትሔዎችና ዜናዎች። ለእርስዎ ብቻ ይደርሳሉ።',
  'Audit log': 'የእንቅስቃሴ መዝገብ', 'Who signed in, who opened which case, and who downloaded which file.': 'ማን እንደገባ፣ የትኛውን ጉዳይ እንደከፈተና የትኛውን ፋይል እንዳወረደ።', 'Search by person, action or case…': 'በሰው፣ በድርጊት ወይም በጉዳይ ይፈልጉ…', 'Nothing recorded yet.': 'እስካሁን ምንም አልተመዘገበም።', 'Newer': 'አዲስ', 'Older': 'ቀድሞ', 'Page {a} of {b}': 'ገጽ {a} ከ{b}',
  'Signed in': 'ገብቷል', 'Wrong password': 'የተሳሳተ የይለፍ ቃል', 'Blocked (locked)': 'ታግዷል (ተቆልፏል)', 'Opened a case': 'ጉዳይ ከፈተ', 'Downloaded a file': 'ፋይል አወረደ', 'Case checked by the public': 'በህዝብ የተፈተሸ ጉዳይ', 'Wrong case check': 'የተሳሳተ ፍተሻ',
  'Check my case': 'ጉዳዬን ልመልከት', 'Enter the case number from your text message and the phone number you gave us.': 'በጽሑፍ መልዕክቱ የደረሰዎትን የጉዳይ ቁጥርና የሰጡንን ስልክ ቁጥር ያስገቡ።', 'Case number': 'የጉዳይ ቁጥር', 'Phone number': 'ስልክ ቁጥር', 'Check': 'ተመልከት', 'Checking…': 'በመፈተሽ ላይ…', 'Home': 'መነሻ',
  'Your case has been received and is waiting to be looked at by the diocese.': 'ጉዳይዎ ደርሷል፤ ሀገረ ስብከቱ እስኪመለከተው እየጠበቀ ነው።', '{a} of {b} finished': '{a} ከ{b} ተጠናቋል', 'With a department': 'በክፍል እጅ', 'In court': 'በፍርድ ቤት', 'Finished': 'ተጠናቋል', 'Being looked at': 'እየታየ ነው', 'Your appointment: {d}, spot {n}': 'ቀጠሮዎ፦ {d}፣ ተራ ቁጥር {n}',
  'News': 'ዜና', 'Churches and people': 'አብያተ ክርስቲያናትና ሰዎች', 'Administration': 'አስተዳደር', '1 day': '1 ቀን', 'Time since this case was registered': 'ጉዳዩ ከተመዘገበ ጀምሮ ያለፈ ጊዜ',
  'Type the case number from your text message, or the phone number you gave us. One of them is enough.': 'በጽሑፍ መልዕክቱ የደረሰዎትን የጉዳይ ቁጥር ወይም የሰጡንን ስልክ ቁጥር ያስገቡ። አንዱ በቂ ነው።', 'or': 'ወይም', 'Show my case': 'ጉዳዬን አሳየኝ', 'Please enter your case number or your phone number.': 'እባክዎ የጉዳይ ቁጥርዎን ወይም ስልክ ቁጥርዎን ያስገቡ።', 'We found {n} cases for this number.': 'ለዚህ ስልክ ቁጥር {n} ጉዳዮች አግኝተናል።', 'Progress': 'ሂደት',
  'Received': 'ደርሷል', 'With the diocese': 'በሀገረ ስብከቱ', 'Being handled': 'እየተሠራበት ነው', 'Please come to the diocese office': 'እባክዎ ወደ ሀገረ ስብከቱ ቢሮ ይምጡ', 'Your turn number: {n}': 'የተራ ቁጥርዎ፦ {n}',
  'We have received your case': 'ጉዳይዎ ደርሶናል', 'It is waiting for the diocese to look at it. You do not need to do anything now.': 'ሀገረ ስብከቱ እስኪመለከተው እየጠበቀ ነው። አሁን ምንም ማድረግ አያስፈልግዎትም።',
  'The diocese is looking at your case': 'ሀገረ ስብከቱ ጉዳይዎን እየተመለከተ ነው', 'We will send your case to the right department. You do not need to do anything now.': 'ጉዳይዎን ወደ ትክክለኛው ክፍል እንልካለን። አሁን ምንም ማድረግ አያስፈልግዎትም።',
  'Your case is being handled': 'ጉዳይዎ እየተሠራበት ነው', 'It is with the department that can solve it. We will send you a text message when there is news.': 'ሊፈታው በሚችለው ክፍል እጅ ነው። ዜና ሲኖር የጽሑፍ መልዕክት እንልክልዎታለን።',
  'Your case is in the court process': 'ጉዳይዎ በፍርድ ሂደት ላይ ነው', 'This part takes longer. We will send you a text message when there is news.': 'ይህ ደረጃ ረዘም ያለ ጊዜ ይወስዳል። ዜና ሲኖር የጽሑፍ መልዕክት እንልክልዎታለን።',
  'Your case is finished': 'ጉዳይዎ ተጠናቋል', 'Everything has been solved. If something is still wrong, please visit the diocese office with your case number.': 'ሁሉም ተፈትቷል። አሁንም የቀረ ችግር ካለ፣ እባክዎ በጉዳይ ቁጥርዎ ወደ ሀገረ ስብከቱ ቢሮ ይምጡ።',
  'Showing {a} of {b}': 'ከ{b} ውስጥ {a} እየታየ ነው', 'Filter by name, church or case number…': 'በስም፣ በቤተ ክርስቲያን ወይም በጉዳይ ቁጥር ያጣሩ…', 'Clear': 'አጽዳ', 'Kind': 'ዓይነት', 
  'Any time': 'ማንኛውም ጊዜ', 'Clear dates': 'ቀኑን አጽዳ', 'Done': 'ተጠናቋል', 
  'Preview': 'አሳይ', 'Download': 'አውርድ', 'Open in new tab': 'በአዲስ ትር ክፈት', 'This kind of file cannot be shown here.': 'ይህ ዓይነት ፋይል እዚህ ሊታይ አይችልም።', 'Word and Excel files must be downloaded to open them.': 'የWord እና Excel ፋይሎችን ለመክፈት ማውረድ ያስፈልጋል።', 
  'Next step': 'ቀጣይ እርምጃ', 'Overview': 'አጠቃላይ', 'People and access': 'ሰዎችና ፈቃድ', 'Files and related': 'ፋይሎችና ተዛማጅ', 'Activity': 'እንቅስቃሴ', 'Waiting for the diocese to review and accept this case.': 'ሀገረ ስብከቱ ጉዳዩን እስኪመለከትና እስኪቀበል በመጠበቅ ላይ።', 'Everything is finished. Nothing more to do.': 'ሁሉም ተጠናቋል። ምንም የቀረ ሥራ የለም።', 'Everything is finished. Issue the letter if the person needs one.': 'ሁሉም ተጠናቋል። ሰውየው ደብዳቤ ከፈለገ ደብዳቤውን ይስጡ።', 'Send each issue to the right department.': 'እያንዳንዱን ጉዳይ ወደ ትክክለኛው ክፍል ይላኩ።', 'The desk is deciding where each issue goes.': 'ጽ/ቤቱ እያንዳንዱ ጉዳይ የት እንደሚሄድ እየወሰነ ነው።', 'One issue is still with a department.': 'አንድ ጉዳይ አሁንም በክፍል እጅ ነው።', 'Issues are still with departments: {n} to go.': 'ጉዳዮች አሁንም በክፍሎች እጅ ናቸው፤ {n} ቀርተዋል።', 
  'How many people are reporting?': 'ስንት ሰዎች ናቸው የሚያመለክቱት?', 'More than 3': 'ከ3 በላይ', 'How many are expected?': 'ስንት ሰዎች ይጠበቃሉ?', '{a} of {b} people listed': 'ከ{b} ውስጥ {a} ሰዎች ተመዝግበዋል', '{n} more to add': '{n} ተጨማሪ ይቀራል', '{n} more than expected': 'ከተጠበቀው {n} ይበልጣል', 'Everyone is listed': 'ሁሉም ተመዝግበዋል', 'Same church and same kind of person as the first person. Write one line per person. You can also paste a list.': 'ቤተ ክርስቲያኑና የሰውየው ዓይነት እንደ መጀመሪያው ሰው ነው። ለእያንዳንዱ ሰው አንድ መስመር ይጻፉ፤ ዝርዝር መለጠፍም ይችላሉ።', 'Add a line': 'መስመር ጨምር', 'Add 5 lines': '5 መስመር ጨምር', 'Paste one person per line': 'አንድ ሰው በአንድ መስመር ለጥፉ', 'Name, phone number and ID number can be in any order, separated by commas.': 'ስም፣ ስልክ ቁጥርና መታወቂያ ቁጥር በማንኛውም ቅደም ተከተል በነጠላ ሰረዝ ተለይተው ሊሆኑ ይችላሉ።', 'Add these people': 'እነዚህን ሰዎች ጨምር', 'Only {a} of {b} people are listed. Save the case now? You can add the others later from the case page.': 'ከ{b} ውስጥ {a} ሰዎች ብቻ ተመዝግበዋል። ጉዳዩን አሁን ልመዝግብ? የቀሩትን በኋላ ከጉዳዩ ገጽ መጨመር ይችላሉ።', 'Not everyone is listed': 'ሁሉም አልተመዘገቡም', 'Save anyway': 'ቢሆንም አስቀምጥ', '{a} of {b} expected people listed': 'ከሚጠበቁት {b} ሰዎች ውስጥ {a} ተመዝግበዋል', 'Add the others in People and access': 'የቀሩትን በ«ሰዎችና ፈቃድ» ውስጥ ይጨምሩ', 
  'Search': 'ፈልግ', 'Nothing found': 'ምንም አልተገኘም', 'The choices shown when registering a person. Add your own, rename or switch one off. Built-in ones keep their special rules.': 'ሰውን ሲመዘግቡ የሚታዩ ምርጫዎች። የራስዎን ይጨምሩ፣ ስም ይቀይሩ ወይም ያጥፉ። አብሮ የተሰሩት ልዩ ደንባቸውን ይዘው ይቆያሉ።',
  'Update': 'አዘምን',
  'Day': 'ቀን', 'Month': 'ወር', 'Year': 'ዓመት', 'Calendar': 'የቀን አቆጣጠር',
  'Case submitted': 'ጉዳዩ ተልኳል', 'Case registered successfully': 'ጉዳዩ በተሳካ ሁኔታ ተመዝግቧል', 'Give this code to the person so they can follow the case.': 'ሰውየው ጉዳዩን እንዲከታተል ይህን ኮድ ይስጡት።', 'The diocese will review it.': 'ሀገረ ስብከቱ ይመረምረዋል።', 'Code copied': 'ኮዱ ተቀድቷል',
  'Backups': 'ምትኬዎች', 'Backup finished': 'ምትኬ ተጠናቋል', 'The database and the documents are saved.': 'የመረጃ ቋቱና ሰነዶቹ ተቀምጠዋል።', 'Every night at 02:00 the database and all uploaded documents are saved automatically. Keep a copy away from this computer too.': 'በየምሽቱ 8:00 ሰዓት (ሌሊት 2:00) የመረጃ ቋቱና የተጫኑ ሰነዶች በራስ-ሰር ይቀመጣሉ። ከዚህ ኮምፒውተር ውጭም አንድ ቅጂ ያስቀምጡ።', 'Backing up…': 'በማስቀመጥ ላይ…', 'Back up now': 'አሁን አስቀምጥ', 'Last backup: {d}': 'የመጨረሻ ምትኬ፡ {d}', 'No backup has been made yet.': 'እስካሁን ምትኬ አልተሠራም።', 'Database': 'የመረጃ ቋት', 'How to restore after a problem': 'ችግር ከተፈጠረ እንዴት መመለስ እንደሚቻል', 'Stop the backend.': 'ባክኤንዱን ያቁሙ።', 'Start the backend again.': 'ባክኤንዱን እንደገና ያስነሱ።', 
  'Saved on this device': 'በዚህ መሣሪያ ላይ ተቀምጧል', 'There is no internet right now. The case will be sent by itself when the connection is back. You can keep working.': 'አሁን ኢንተርኔት የለም። ግንኙነቱ ሲመለስ ጉዳዩ በራሱ ይላካል። ሥራዎን መቀጠል ይችላሉ።', 'Saved case sent': 'የተቀመጠው ጉዳይ ተልኳል', '{n} saved cases sent': '{n} የተቀመጡ ጉዳዮች ተልከዋል', 'They were registered on the server now that the internet is back.': 'ኢንተርኔት ስለተመለሰ አሁን በአገልጋዩ ተመዝግበዋል።', 'Some documents could not be uploaded. Open the case and add them again.': 'አንዳንድ ሰነዶች አልተጫኑም። ጉዳዩን ከፍተው እንደገና ያክሏቸው።', 'No internet connection': 'የኢንተርኔት ግንኙነት የለም', 'A saved case could not be registered': 'የተቀመጠ ጉዳይ መመዝገብ አልተቻለም', 'Sending saved cases…': 'የተቀመጡ ጉዳዮችን በመላክ ላይ…', '{n} case(s) saved on this device, waiting to be sent.': '{n} ጉዳይ(ዮች) በዚህ መሣሪያ ላይ ተቀምጠው ለመላክ ይጠብቃሉ።', 'You can still register cases. They are kept on this device and sent when the internet is back.': 'አሁንም ጉዳዮችን መመዝገብ ይችላሉ። በዚህ መሣሪያ ላይ ይቀመጡና ኢንተርኔት ሲመለስ ይላካሉ።', '{n} need(s) your attention.': '{n} ትኩረትዎን ይፈልጋል።', 'Hide': 'ደብቅ', 'View': 'እይ', 'Try again': 'እንደገና ሞክር', 'Delete saved case': 'የተቀመጠ ጉዳይ ሰርዝ', 'Delete this saved case? It has not been registered yet and cannot be recovered.': 'ይህ የተቀመጠ ጉዳይ ይሰረዝ? ገና አልተመዘገበም፤ መመለስም አይቻልም።', 'document(s)': 'ሰነድ(ዶች)', 'registered, uploading documents': 'ተመዝግቧል፣ ሰነዶችን በመጫን ላይ', 
  'Title': 'ማዕረግ', 'optional': 'አማራጭ', 'Will appear as': 'እንዲህ ይታያል', '{x}: please enter the last name.': '{x}፦ የአባት ስም ያስገቡ።', 'Titles before a name': 'ከስም በፊት የሚመጡ ማዕረጎች', 'Ato, Kesis, Deacon… shown before the name. Add your own, rename or switch one off.': 'አቶ፣ ቀሲስ፣ ዲያቆን… ከስም በፊት ይታያሉ። የራስዎን ይጨምሩ፣ ስም ይቀይሩ ወይም ያጥፉ።', 
  'and {n} more': 'እና ሌሎች {n}',
  'How the case number is sent': 'የጉዳይ ቁጥሩ እንዴት ይላካል',
  'Text message': 'የጽሑፍ መልእክት',
  'The case number can be sent to this email address.': 'የጉዳይ ቁጥሩ ወደዚህ ኢሜይል ሊላክ ይችላል።',
  'Send the case number first by': 'የጉዳይ ቁጥሩ መጀመሪያ የሚላክበት መንገድ',
  'If that is not possible, use the other way': 'ካልተቻለ ሌላውን መንገድ ተጠቀም',
  'Not possible means the person gave no email or phone number for it, or sending failed. Staff can always send it again by either way from the case.': 'ካልተቻለ ማለት ሰውየው ለዚያ መንገድ ኢሜይል ወይም ስልክ ቁጥር አልሰጡም ወይም መላኩ አልተሳካም ማለት ነው። ሠራተኞች ከጉዳዩ ገጽ በሁለቱም መንገድ እንደገና መላክ ይችላሉ።',
  'Filter by name, phone, email, church or case number…': 'በስም፣ በስልክ፣ በኢሜይል፣ በአብያተ ክርስቲያናት ወይም በጉዳይ ቁጥር ፈልግ…',
  'If the person lost their case number, check their ID first. It is only sent to the phone or email already on this case.': 'ሰውየው የጉዳይ ቁጥራቸውን ካጡ መጀመሪያ መታወቂያቸውን ያረጋግጡ። ቁጥሩ የሚላከው በዚህ ጉዳይ ላይ ወደ ተመዘገበው ስልክ ወይም ኢሜይል ብቻ ነው።',
  'Correct': 'አስተካክል',
  'Save correction': 'ማስተካከያውን አስቀምጥ',
  'Other phone numbers (separate with a comma)': 'ሌሎች ስልክ ቁጥሮች (በኮማ ለዩ)',
  'Role in this case': 'በጉዳዩ ውስጥ ያለው ሚና',
  'Working status': 'የሥራ ሁኔታ',
  'This person’s details are shared by all their cases. Every correction is written in the case history.': 'የዚህ ሰው መረጃ በሁሉም ጉዳዮቹ ላይ ይጋራል። እያንዳንዱ ማስተካከያ በጉዳዩ ታሪክ ውስጥ ይመዘገባል።',
  'Every correction is written in the case history.': 'እያንዳንዱ ማስተካከያ በጉዳዩ ታሪክ ውስጥ ይመዘገባል።',
  'What is it about?': 'ስለ ምንድን ነው?',
  'Send the case number': 'የጉዳይ ቁጥሩን ላክ',
  'The person receives their case number, and any appointment, by text or email.': 'ሰውየው የጉዳይ ቁጥራቸውንና ቀጠሮ ካለ በጽሑፍ መልእክት ወይም በኢሜይል ይቀበላሉ።',
  'no phone number': 'ስልክ ቁጥር የለም',
  'Add email': 'ኢሜይል ጨምር',
  'Send text message': 'የጽሑፍ መልእክት ላክ',
  'Send email': 'ኢሜይል ላክ',
  'to {x}': 'ወደ {x}',
  'No phone number on this case': 'በዚህ ጉዳይ ላይ ስልክ ቁጥር የለም',
  'Add an email first': 'መጀመሪያ ኢሜይል ይጨምሩ',
  'Nothing has been sent to the person yet.': 'ለሰውየው እስካሁን ምንም አልተላከም።',
  'Sent': 'ተልኳል',
  'Not sent': 'አልተላከም',
  'Prepared only (sending is not switched on)': 'ተዘጋጅቷል ብቻ (መላክ ገና አልበራም)',
  'Hide earlier messages': 'የቀደሙትን ደብቅ',
  'Show all {n} messages': 'ሁሉንም {n} መልእክቶች አሳይ',
  'Correct details': 'መረጃውን አስተካክል',
  'Language of the messages (text and email)': 'የመልእክቶቹ ቋንቋ (የጽሑፍ መልእክትና ኢሜይል)',
  'Web address of this app (put in the messages)': 'የዚህ መተግበሪያ የድር አድራሻ (በመልእክቶቹ ውስጥ ይገባል)',
  'The messages then tell the person where to follow their case. Leave it empty to send no link.': 'መልእክቶቹ ሰውየው ጉዳዩን የሚከታተልበትን ቦታ ይነግራሉ። አገናኝ ላለመላክ ባዶ ይተዉት።',
  'Please enter your case number and your email or phone number.': 'እባክዎ የጉዳይ ቁጥርዎንና ኢሜይልዎን ወይም ስልክ ቁጥርዎን ያስገቡ።',
  'Please type the 6 digits of the code.': 'እባክዎ የኮዱን 6 አሃዞች ይጻፉ።',
  'Type your case number and the email or phone number you gave us. We will send you a code to make sure it is you.': 'የጉዳይ ቁጥርዎንና የሰጡንን ኢሜይል ወይም ስልክ ቁጥር ያስገቡ። እርስዎ መሆንዎን ለማረጋገጥ ኮድ እንልክልዎታለን።',
  'Email or phone number': 'ኢሜይል ወይም ስልክ ቁጥር',
  'name@example.com or 0912 34 56 78': 'name@example.com ወይም 0912 34 56 78',
  'Send me a code': 'ኮድ ላኩልኝ',
  'Enter the code': 'ኮዱን ያስገቡ',
  'If the details match a case, we have sent a 6-digit code to that email or phone. It works for {n} minutes.': 'ዝርዝሩ ከአንድ ጉዳይ ጋር ከተመሳሰለ ባለ 6 አሃዝ ኮድ ወደ ኢሜይሉ ወይም ስልኩ ልከናል። ለ{n} ደቂቃ ያገለግላል።',
  'Code': 'ኮድ',
  'Send a new code': 'አዲስ ኮድ ላክ',
  'Send a new code in {s}s': 'አዲስ ኮድ በ{s} ሰከንድ ውስጥ ላክ',
  'Change the details': 'ዝርዝሩን ቀይር',
  'This page closes in': 'ይህ ገጽ የሚዘጋው በ',
  'Close': 'ዝጋ',
  'Time is over': 'ጊዜው አልቋል',
  'To keep your case private, this page has closed. You can check again with a new code.': 'የጉዳይዎን ግላዊነት ለመጠበቅ ይህ ገጽ ተዘግቷል። በአዲስ ኮድ እንደገና ማየት ይችላሉ።',
  'Check again': 'እንደገና ይመልከቱ',
  'Check here again later to see how it is going.': 'እንዴት እየሄደ እንደሆነ ለማየት በኋላ እዚህ እንደገና ይመልከቱ።',
  'Customers checking their case': 'ጉዳያቸውን የሚከታተሉ ደንበኞች',
  'A customer enters the case number and their email or phone, then a one-time code that we send to the contact on the case.': 'ደንበኛው የጉዳይ ቁጥሩንና ኢሜይሉን ወይም ስልኩን ያስገባል፤ ከዚያም በጉዳዩ ላይ ወዳለው አድራሻ የምንልከውን የአንድ ጊዜ ኮድ ያስገባል።',
  'The code works for (minutes)': 'ኮዱ የሚያገለግልበት ጊዜ (ደቂቃ)',
  'The case stays visible for (minutes)': 'ጉዳዩ የሚታይበት ጊዜ (ደቂቃ)',
  'Send messages in': 'መልእክቶች የሚላኩበት ቋንቋ',
  'The whole message and email will be in this language.': 'መልእክቱና ኢሜይሉ በሙሉ በዚህ ቋንቋ ይሆናል።',
  'Default (Amharic)': 'ነባሪ (አማርኛ)',
  'Default message language (when the customer did not choose)': 'ነባሪ የመልእክት ቋንቋ (ደንበኛው ካልመረጠ)',
  'Last update': 'የመጨረሻ ለውጥ',
  'What happens next': 'ቀጣዩ ደረጃ',
  'What has happened so far': 'እስካሁን የሆነው',
  'Your case was registered': 'ጉዳይዎ ተመዘገበ',
  'Your case was sent to a department': 'ጉዳይዎ ወደ ክፍል ተላከ',
  'Your case moved to the court process': 'ጉዳይዎ ወደ ፍርድ ሂደት ገባ',
  'A committee is looking into your case': 'ኮሚቴ ጉዳይዎን እየመረመረ ነው',
  'A part of your case was finished': 'የጉዳይዎ አንድ ክፍል ተጠናቀቀ',
  'An appointment was set for you': 'ቀጠሮ ተይዞልዎታል',
  'Next: the diocese reads your case.': 'ቀጣይ፦ ሀገረ ስብከቱ ጉዳይዎን ያነባል።',
  'Next: your case is sent to the right department.': 'ቀጣይ፦ ጉዳይዎ ወደ ትክክለኛው ክፍል ይላካል።',
  'Next: the department works on it and finishes it.': 'ቀጣይ፦ ክፍሉ ጉዳዩን ይሠራል፤ ይጨርሳል።',
  'Next: the court process continues. This can take time.': 'ቀጣይ፦ የፍርድ ሂደቱ ይቀጥላል። ጊዜ ሊወስድ ይችላል።',
  'Questions? Visit the diocese office with your case number.': 'ጥያቄ አለዎት? የጉዳይ ቁጥርዎን ይዘው ሀገረ ስብከቱ ቢሮ ይምጡ።',
  'You were signed out because the screen was not used for {n} minutes. Please sign in again.': 'ለ{n} ደቂቃ ማያ ገጹ ስላልተነካ ወጥተዋል። እባክዎ እንደገና ይግቡ።',
  'You will be signed out in 1 minute because the screen is not being used. Move the mouse or press a key to stay signed in.': 'ማያ ገጹ ስለማይነካ በ1 ደቂቃ ውስጥ ይወጣሉ። ለመቆየት አይጥ ያንቀሳቅሱ ወይም ማንኛውንም ቁልፍ ይጫኑ።',
  'Churches ask the diocese for help here. Leaders approve or decline, and the office marks when the help is given.': 'አብያተ ክርስቲያናት እዚህ ከሀገረ ስብከቱ እርዳታ ይጠይቃሉ። መሪዎች ይፈቅዳሉ ወይም ይከለክላሉ፤ ቢሮው እርዳታው ሲሰጥ ምልክት ያደርጋል።',
  'New request': 'አዲስ ጥያቄ',
  'New charity request': 'አዲስ የበጎ አድራጎት ጥያቄ',
  'Kind of request': 'የጥያቄው ዓይነት',
  'Amount asked (Birr), if any': 'የተጠየቀው መጠን (ብር)፣ ካለ',
  'What does the church need, and why?': 'ቤተ ክርስቲያኑ ምን ያስፈልገዋል፣ ለምን?',
  'Save request': 'ጥያቄውን አስቀምጥ',
  'Waiting for a decision': 'ውሳኔ በመጠበቅ ላይ',
  'Approved': 'ተፈቅዷል',
  'Declined': 'ተከልክሏል',
  'Help given': 'እርዳታ ተሰጥቷል',
  'No requests here.': 'እዚህ ምንም ጥያቄ የለም።',
  'The request was recorded.': 'ጥያቄው ተመዝግቧል።',
  'Why is this request declined?': 'ይህ ጥያቄ ለምን ተከለከለ?',
  'Decline the request': 'ጥያቄውን መከልከል',
  'Approve this request from {x}?': 'ከ{x} የመጣውን ጥያቄ ይፍቀዱ?',
  'Mark the help as given to {x}?': 'እርዳታው ለ{x} መሰጠቱን ምልክት ያድርጉ?',
  'Yes, it was given': 'አዎ፣ ተሰጥቷል',
  'Mark help as given': 'እርዳታው ተሰጥቷል ብለህ ምልክት አድርግ',
  'Kinds of charity request': 'የበጎ አድራጎት ጥያቄ ዓይነቶች',
  'Shown when a church asks the diocese for help. Add your own, rename or switch one off.': 'ቤተ ክርስቲያን ከሀገረ ስብከቱ እርዳታ ሲጠይቅ ይታያል። የራስዎን ይጨምሩ፣ ስም ይቀይሩ ወይም ያጥፉ።',
  'Birr': 'ብር',
  'Approve': 'ፍቀድ',
  'Decline': 'ከልክል',
  'Announcements': 'ማስታወቂያዎች',
  'Tell customers when something changes, for example an appointment is moved. Each person gets the message in their own language, by email first and by text as the backup.': 'አንድ ነገር ሲቀየር ለደንበኞች ያሳውቁ፣ ለምሳሌ ቀጠሮ ሲተላለፍ። እያንዳንዱ ሰው መልእክቱን በራሱ ቋንቋ ይቀበላል፤ በመጀመሪያ በኢሜይል፣ በመጠባበቂያነት በጽሑፍ መልእክት።',
  '1. Who should get it?': '1. ማን ይቀበለው?',
  'Everyone with an appointment on a day': 'በአንድ ቀን ቀጠሮ ያላቸው ሁሉ',
  'One case': 'አንድ ጉዳይ',
  'Day of the appointments': 'የቀጠሮዎቹ ቀን',
  'No case matches.': 'ምንም ጉዳይ አልተገኘም።',
  'This reaches {n} case(s).': 'ይህ {n} ጉዳይ ላይ ይደርሳል።',
  '2. What should it say?': '2. ምን ይበል?',
  'Start from a saved text': 'ከተቀመጠ ጽሑፍ ይጀምሩ',
  'Write my own': 'የራሴን ልጻፍ',
  'Delete template': 'አብነቱን ሰርዝ',
  'You can write {name}, {code} and {date}. They are filled in for each person.': '{name}፣ {code} እና {date} ብለው መጻፍ ይችላሉ። ለእያንዳንዱ ሰው ይሞላሉ።',
  'Message': 'መልእክት',
  'Customers who chose Amharic get the Amharic text, the others get English. If one is empty, the other is used.': 'አማርኛ የመረጡ ደንበኞች የአማርኛውን ጽሑፍ፣ ሌሎቹ እንግሊዝኛውን ይቀበላሉ። አንዱ ባዶ ከሆነ ሌላው ይጠቅማል።',
  '3. How should it be sent?': '3. እንዴት ይላክ?',
  'As set in Settings (email first, text as backup)': 'በቅንብሮች እንደተዘጋጀው (መጀመሪያ ኢሜይል፣ መጠባበቂያ ጽሑፍ)',
  'Email only': 'ኢሜይል ብቻ',
  'Text message only': 'የጽሑፍ መልእክት ብቻ',
  'Both': 'ሁለቱም',
  'Send the announcement': 'ማስታወቂያውን ላክ',
  'Save as template': 'እንደ አብነት አስቀምጥ',
  'Sent before': 'ቀድሞ የተላኩ',
  'Nothing has been sent yet.': 'እስካሁን ምንም አልተላከም።',
  'Reached {a} of {b} cases.': 'ከ{b} ጉዳዮች {a} ላይ ደርሷል።',
  'Name for this template': 'የዚህ አብነት ስም',
  'Template saved.': 'አብነቱ ተቀምጧል።',
  'Delete the template “{n}”?': 'አብነቱ “{n}” ይሰረዝ?',
  'Send this message to {n} case(s)? It cannot be taken back.': 'ይህ መልእክት ለ{n} ጉዳይ ይላክ? መልሶ መውሰድ አይቻልም።',
  'No case matches. Check the date or the case number.': 'ምንም ጉዳይ አልተገኘም። ቀኑን ወይም የጉዳይ ቁጥሩን ያረጋግጡ።',
  'Send': 'ላክ',
  'Done. The church was told by email.': 'ተፈጽሟል። ቤተ ክርስቲያኑ በኢሜይል ተነግሯል።',
  'Done. This church has no email address, so please tell them by phone. You can add the email in Churches.': 'ተፈጽሟል። ይህ ቤተ ክርስቲያን ኢሜይል የለውም፤ እባክዎ በስልክ ያሳውቁ። ኢሜይሉን በ«አብያተ ክርስቲያናት» ውስጥ መጨመር ይችላሉ።',
  'Done, but the email to the church could not be sent. Please tell them by phone.': 'ተፈጽሟል፣ ነገር ግን ወደ ቤተ ክርስቲያኑ ኢሜይል መላክ አልተቻለም። እባክዎ በስልክ ያሳውቁ።',
  'Text message and email': 'የጽሑፍ መልእክት እና ኢሜይል',
  'Each person gets it on the phone number or email address they gave. Staff can also send it again by either way from the case.': 'እያንዳንዱ ሰው በሰጠው ስልክ ወይም ኢሜይል ይደርሰዋል። ሠራተኞች ከጉዳዩ ገጽ በሁለቱም መንገድ እንደገና መላክ ይችላሉ።',
  'Emails are sent through the mail server.': 'ኢሜይሎች በኢሜይል አገልጋዩ በኩል ይላካሉ።',
  'Emails are not sent yet: they are only written to the server log. Ask the developer to set up the mail server (MAIL_MODE=smtp) in the server settings.': 'ኢሜይሎች ገና አይላኩም፤ በአገልጋዩ መዝገብ ብቻ ይጻፋሉ። ገንቢውን የኢሜይል አገልጋዩን (MAIL_MODE=smtp) እንዲያዘጋጅ ይጠይቁ።',
  'Email sent.': 'ኢሜይል ተልኳል።',
  'The last email could not be sent.': 'የመጨረሻው ኢሜይል መላክ አልተቻለም።',
  'Email prepared (email sending is not switched on yet).': 'ኢሜይል ተዘጋጅቷል (ኢሜይል መላክ ገና አልበራም)።',
  'Case number sent by email.': 'የጉዳይ ቁጥሩ በኢሜይል ተልኳል።',
  'Nothing sent to the person yet.': 'ለሰውየው ገና ምንም አልተላከም።',
  'Send by text': 'በጽሑፍ መልእክት ላክ',
  'Send by email': 'በኢሜይል ላክ',
  'Weight': 'ክብደት',
  'How much time this case takes. Heavier cases are served first.': 'ይህ ጉዳይ ምን ያህል ጊዜ እንደሚወስድ። ከባድ ጉዳዮች መጀመሪያ ይስተናገዳሉ።',
  'Weight of each type of case': 'የእያንዳንዱ የጉዳይ ዓይነት ክብደት',
  'The weight says how much time a case takes: 1 is light, 10 is very heavy. In a department, heavier cases are served first, then the rest in the order they arrived. You can change the weight of one case on the case itself.': 'ክብደት አንድ ጉዳይ ምን ያህል ጊዜ እንደሚወስድ ያሳያል፤ 1 ቀላል፣ 10 በጣም ከባድ። በመምሪያ ውስጥ ከባድ ጉዳዮች መጀመሪያ ይስተናገዳሉ፤ ከዚያ የቀሩት በመጡበት ቅደም ተከተል። የአንድን ጉዳይ ክብደት በጉዳዩ ገጽ መቀየር ይችላሉ።',
  'They are listed in the order they must be served: urgent first, then heavier cases, then first come, first served.': 'መስተናገድ ባለባቸው ቅደም ተከተል ተዘርዝረዋል፦ አስቸኳይ መጀመሪያ፣ ከዚያ ከባድ ጉዳዮች፣ ከዚያ ቀድሞ የመጣ ቀድሞ ይስተናገዳል።',
  'Settings': 'ቅንብሮች', 'These lists fill the dropdowns in the whole app. Add a new entry here and it appears in every form, filter and report.': 'እነዚህ ዝርዝሮች በመተግበሪያው ያሉትን ሁሉንም ምርጫዎች ይሞላሉ። እዚህ አዲስ ሲጨምሩ በሁሉም ቅጽ፣ ማጣሪያና ሪፖርት ይታያል።',
  'Types of issue': 'የጉዳይ ዓይነቶች', 'Shown when registering a case or a sub-case, and when choosing what a department handles.': 'ጉዳይ ወይም ንዑስ ጉዳይ ሲመዘገብና ክፍል የሚያስተናግደውን ሲመርጡ ይታያል።',
  'Churches are grouped by these. Renaming one moves its churches along.': 'አብያተ ክርስቲያናት በእነዚህ ይመደባሉ። ስም ሲቀይሩ አብያተ ክርስቲያናቱ አብረው ይዛወራሉ።',
  'Name in English': 'ስም በእንግሊዝኛ', 'Name in Amharic (optional)': 'ስም በአማርኛ (አማራጭ)', 'Added. It now shows in every list.': 'ተጨምሯል። አሁን በሁሉም ዝርዝር ይታያል።', 'Saved': 'ተቀምጧል',
  'Delete “{n}”?': '“{n}” ይሰረዝ?', 'Delete': 'ሰርዝ', 'used {n} times': '{n} ጊዜ ጥቅም ላይ ውሏል', 'switched off': 'ጠፍቷል', 'built in': 'አብሮ የተሰራ', 'Edit': 'አስተካክል', 'Switch off': 'አጥፋ', 'Switch on': 'አብራ', 'Nothing here yet.': 'ገና ምንም የለም።', 'Cancel': 'ተው', 'Save': 'አስቀምጥ',
  'Phone number': 'ስልክ ቁጥር', 'Another phone number (optional)': 'ሌላ ስልክ ቁጥር (አማራጭ)', 'Add another phone number': 'ሌላ ስልክ ቁጥር ጨምር', 'Remove': 'አስወግድ',
  'This person has no phone (admin allows it)': 'ይህ ሰው ስልክ የለውም (አስተዳዳሪው ፈቅዷል)', '{x}: please enter a phone number.': '{x}፦ እባክዎ ስልክ ቁጥር ይጻፉ።', 'No phone (allowed by admin)': 'ስልክ የለም (አስተዳዳሪው ፈቅዷል)', '{n} have no phone number yet.': '{n} ሰዎች ገና ስልክ ቁጥር የላቸውም።',
  'Sub-city: {x}': 'ክፍለ ከተማ፦ {x}', 'Sub-city not set for this church yet. Ask the administrator to set it in Churches.': 'ለዚህ ቤተ ክርስቲያን ክፍለ ከተማ ገና አልተገለጸም። አስተዳዳሪው በቤተ ክርስቲያናት ገጽ እንዲያስቀምጠው ይጠይቁ።',
  'Which sub-city has the most issues': 'ብዙ ጉዳይ ያለው ክፍለ ከተማ የትኛው ነው', 'by the church of the person who came': 'በመጣው ሰው ቤተ ክርስቲያን መሠረት', 'Churches with the most issues': 'ብዙ ጉዳይ ያላቸው አብያተ ክርስቲያናት', 'Issues': 'ጉዳዮች', 'Cases': 'ጉዳዮች', 'Resolved': 'የተፈቱ', 'What kind of issues': 'ምን ዓይነት ጉዳዮች', 'Church': 'ቤተ ክርስቲያን', 'No cases yet.': 'ገና ጉዳይ የለም።',
}

const CATEGORY_AM = { HR: 'ሰው ሀብት', Finance: 'ፋይናንስ', Management: 'አስተዳደር', Court: 'ፍርድ ቤት', Unclear: 'ገና ግልጽ ያልሆነ' }
const cat = k => CATEGORY_AM[k] || k
/** Department names are typed by the admin; the standard ones have an Amharic name. */
const dn = n => String(n).split(', ').map(x => AM[x] || x).join('፣ ')

/** Sentences with names and numbers. Each returns the Amharic text. */
const PATTERNS = [
  [/^(\d+) issues? resolved$/, m => `${m[1]} ጉዳይ ተፈቷል`],
  [/^(\d+) of (\d+) issues? resolved$/, m => `ከ${m[2]} ጉዳዮች ${m[1]} ተፈቷል`],
  [/^(\d+)\/(\d+) resolved$/, m => `${m[1]}/${m[2]} ተፈቷል`],
  [/^(\d+) issues?$/, m => `${m[1]} ጉዳይ`],
  [/^(\d+) church(?:es)? on the list\. These appear when registering a case\.$/, m => `${m[1]} አብያተ ክርስቲያናት በዝርዝሩ ላይ አሉ። ጉዳይ ሲመዘገብ ይታያሉ።`],
  [/^Page (\d+) of (\d+)$/, m => `ገጽ ${m[1]} ከ${m[2]}`],
  [/^See all (\d+) results →?$/, m => `ሁሉንም ${m[1]} ውጤቶች ይመልከቱ →`],
  [/^No case found for “(.*)”\. Check the spelling or the code\.$/, m => `ለ“${m[1]}” ምንም ጉዳይ አልተገኘም። ፊደሉን ወይም ኮዱን ያረጋግጡ።`],
  [/^No match for “(.*)”\.$/, m => `ለ“${m[1]}” ምንም አልተገኘም።`],
  [/^Notifications, (\d+) unread$/, m => `ማሳወቂያዎች፣ ${m[1]} ያልተነበቡ`],
  [/^group of (\d+)$/, m => `የ${m[1]} ሰዎች ቡድን`],
  [/^About: (.*)$/, m => `ስለ፦ ${m[1]}`],
  [/^about (.*)$/, m => `ስለ ${m[1]}`],
  [/^with (.*)$/, m => `ከ${dn(m[1])} ጋር`],
  [/^(\d+) cases are about this person$/, m => `${m[1]} ጉዳዮች ስለዚህ ሰው ናቸው`],
  [/^In (\d+) cases on record$/, m => `በመዝገብ ላይ በ${m[1]} ጉዳዮች ውስጥ አለ`],
  [/^Returns (.+?)( \(overdue\)| \(today\))?$/, m => `የሚመለሱት ${m[1]}${m[2] ? (m[2].includes('overdue') ? ' (ጊዜው አልፏል)' : ' (ዛሬ)') : ''}`],
  [/^Resolved (.+?)(?: by (.+?))? \(@(.+?)\)(?: — (.*))?$/, m => `ተፈቷል ${m[1]}${m[2] ? ' በ' + dn(m[2].replace(/^ by /, '')) : ''} (@${m[3]})${m[4] ? ' — ' + m[4] : ''}`],
  [/^Resolved (.+?) by @(\S+)(?: — (.*))?$/, m => `ተፈቷል ${m[1]} በ@${m[2]}${m[3] ? ' — ' + m[3] : ''}`],
  [/^In court since (.+?) ·$/, m => `ከ${m[1]} ጀምሮ በፍርድ ቤት ·`],
  [/^acknowledged by @(\S+)$/, m => `በ@${m[1]} ተረጋግጧል`],
  [/^(.*) ★suggested$/, m => `${m[1]} ★የሚመከር`],
  [/^Registered (.+?) by @(\S+)$/, m => `የተመዘገበው ${m[1]} በ@${m[2]}`],
  [/^Reported by a group \((\d+)\)$/, m => `በቡድን የቀረበ (${m[1]})`],
  [/^Received (.*)$/, m => `ተቀብሏል ${m[1]}`],
  [/^person returns$/, () => 'ሰውየው የሚመለሱት'],
  [/^(\d+) staff accounts?$/, m => `${m[1]} የሠራተኛ መለያዎች`],
  [/^(.+) · switched off$/, m => `${m[1]} · ጠፍቷል`],
  [/^Waiting \((\d+)\)$/, m => `በመጠባበቅ ላይ (${m[1]})`],
  [/^Unread \((\d+)\)$/, m => `ያልተነበቡ (${m[1]})`],
  [/^(.+) inbox$/, m => `${dn(m[1])} ገቢ ጉዳዮች`],
  [/^Issues sent to (your department|this department)\. Finishing one tells the desk straight away\.$/, m => `ወደ ${m[1] === 'your department' ? 'መምሪያዎ' : 'ይህ መምሪያ'} የተላኩ ጉዳዮች። አንዱን ሲጨርሱ ወዲያውኑ ለጠረጴዛው ይነገራል።`],
  [/^Issues sent to (your department|this department)\. Resolving one tells the desk straight away\.$/, m => `ለ${m[1] === 'your department' ? 'መምሪያዎ' : 'ይህ መምሪያ'} የተላኩ ጉዳዮች። አንዱን ሲፈቱ ጠረጴዛው ወዲያውኑ ይነገረዋል።`],
  [/^Issue (\d+)$/, m => `ጉዳይ ${m[1]}`],
  [/^Person (\d+)$/, m => `ሰው ${m[1]}`],
  [/^Person (\d+) it is about$/, m => `ጉዳዩ የሚመለከተው ሰው ${m[1]}`],
  [/^Person (\d+) reporting$/, m => `ጉዳይ የሚያቀርበው ሰው ${m[1]}`],
  [/^(\d+) issues in one case\. Consider noting which one is most urgent\.$/, m => `በአንድ ጉዳይ ውስጥ ${m[1]} ጉዳዮች አሉ። የትኛው በጣም አስቸኳይ እንደሆነ ማስታወሱን ያስቡበት።`],
  [/^(.+) · in (\d+) cases? \((\d+) still active\)$/, m => `${m[1]} · በ${m[2]} ጉዳዮች ውስጥ (${m[3]} አሁንም ንቁ ናቸው)`],
  [/^(\d+) earlier cases? (?:is|are) about this person$/, m => `${m[1]} ቀደምት ጉዳዮች ስለዚህ ሰው ናቸው`],
  [/^(\d+) new cases? this week · (\d+) still being handled\.$/, m => `በዚህ ሳምንት ${m[1]} አዲስ ጉዳዮች · ${m[2]} አሁንም በሂደት ላይ ናቸው።`],
  [/^Welcome! Register the first case to see your reports come alive\.$/, () => 'እንኳን ደህና መጡ! ሪፖርቶችዎ ሕያው ሆነው ለማየት የመጀመሪያውን ጉዳይ ይመዝግቡ።'],
  [/^(\d+) in the last 7 days$/, m => `ባለፉት 7 ቀናት ${m[1]}`],
  [/^(\d+) in court$/, m => `${m[1]} በፍርድ ቤት`],
  [/^(\d+)% resolution rate$/, m => `${m[1]}% የመፍታት መጠን`],
  [/^(\d+) overdue$/, m => `${m[1]} ጊዜው ያለፈባቸው`],
  [/^(\d+) came back$/, m => `${m[1]} ተመልሰዋል`],
  [/^(\d+) waiting · (\d+) resolved$/, m => `${m[1]} በመጠባበቅ ላይ · ${m[2]} ተፈቷል`],
  [/^(.+): (\d+) cases?$/, m => `${m[1]}፦ ${m[2]} ጉዳይ`],
  [/^court issues? waiting for your acknowledgment$/, () => 'የእርስዎን ማረጋገጫ የሚጠብቁ የፍርድ ቤት ጉዳዮች'],
  [/^(\d+) min ago$/, m => `ከ${m[1]} ደቂቃ በፊት`], [/^(\d+) h ago$/, m => `ከ${m[1]} ሰዓት በፊት`], [/^(\d+) d ago$/, m => `ከ${m[1]} ቀን በፊት`], [/^just now$/, () => 'አሁን'],
  [/^(\d+) churches?$/, m => `${m[1]} አብያተ ክርስቲያናት`],
  [/^These files could not be uploaded: (.*)\. Add them again below\.$/, m => `እነዚህ ፋይሎች አልተጫኑም፦ ${m[1]}። ከታች እንደገና ይጨምሩ።`],
  [/^Resolved, but these files were not saved: (.*)$/, m => `ተፈቷል፣ ግን እነዚህ ፋይሎች አልተቀመጡም፦ ${m[1]}`],
  [/^(.+): please choose the church from the list \(start typing its name\)\.$/, m => `${m[1]}፦ እባክዎ ቤተ ክርስቲያኑን ከዝርዝሩ ይምረጡ (ስሙን መጻፍ ይጀምሩ)።`],
  [/^Please choose the church from the list \(start typing its name\)\.$/, () => 'እባክዎ ቤተ ክርስቲያኑን ከዝርዝሩ ይምረጡ (ስሙን መጻፍ ይጀምሩ)።'],
  [/^(.+): please enter the name\.$/, m => `${m[1]}፦ እባክዎ ስሙን ያስገቡ።`],
  [/^Issue (\d+): please describe the cause, or mark it “Not clear yet”\.$/, m => `ጉዳይ ${m[1]}፦ እባክዎ መንስኤውን ይግለጹ ወይም “ገና ግልጽ ያልሆነ” ብለው ምልክት ያድርጉ።`],
  [/^You were added to case (\S+)$/, m => `ወደ ጉዳይ ${m[1]} ተጨምረዋል`],
  [/^Access given to (.+)$/, m => `ለ${m[1]} መዳረሻ ተሰጥቷል`],
  [/^Access removed from (.+)$/, m => `ከ${m[1]} መዳረሻ ተወግዷል`],
  [/^Administrators, people with the “see all cases” privilege, @(.+) \(who registered it\) and the departments it was sent to always have access\. Add anyone else here\.$/, m => `አስተዳዳሪዎች፣ “ሁሉንም ጉዳዮች ማየት” መብት ያላቸው ሰዎች፣ @${m[1]} (የመዘገበው) እና ጉዳዩ የተላከላቸው መምሪያዎች ሁልጊዜ መዳረሻ አላቸው። ሌላ ማንኛውንም ሰው እዚህ ይጨምሩ።`],
  [/^(.+) \(@(\S+)\)$/, m => `${m[1]} (@${m[2]})`],
  [/^@(\S+) · added by @(\S+)$/, m => `@${m[1]} · የጨመረው @${m[2]}`],
  [/^Remove “(.*)”\?$/, m => `“${m[1]}” ይወገድ?`],
  [/^New password for (.*) \(min 8 characters\):$/, m => `ለ${m[1]} አዲስ የይለፍ ቃል (ቢያንስ 8 ቁምፊዎች)፦`],
  // messages written by the server
  [/^New (HR|Finance|Management|Court|Unclear) issue for (.+)$/, m => `ለ${dn(m[2])} አዲስ የ${cat(m[1])} ጉዳይ`],
  [/^Case (\S+) fully resolved$/, m => `ጉዳይ ${m[1]} ሙሉ በሙሉ ተፈቷል`],
  [/^Case (\S+) is in court$/, m => `ጉዳይ ${m[1]} በፍርድ ቤት ነው`],
  [/^Court case (\S+) acknowledged$/, m => `የፍርድ ቤት ጉዳይ ${m[1]} ተረጋግጧል`],
  [/^Acknowledged by (.+)$/, m => `በ${m[1]} ተረጋግጧል`],
  [/^Needs your acknowledgment · (.+)$/, m => `የእርስዎን ማረጋገጫ ይፈልጋል · ${m[1]}`],
  [/^Case (\S+) · (.+?)(?: — (.*))?$/, m => `ጉዳይ ${m[1]} · ${m[2]}${m[3] ? ' — ' + m[3] : ''}`],
  [/^(HR|Finance|Management|Court|Unclear) issue sent to (.+?)(?:\. Person asked to come back on (\d{4}-\d\d-\d\d))?(?:\. ([\s\S]*))?$/, m => `የ${cat(m[1])} ጉዳይ ወደ ${dn(m[2])} ተልኳል${m[3] ? '። ሰውየው በ' + m[3] + ' እንዲመለሱ ተጠይቀዋል' : ''}${m[4] ? '። ' + m[4] : ''}`],
  [/^(HR|Finance|Management|Court|Unclear) issue resolved by (.+?)(?:\. ([\s\S]*))?$/, m => `የ${cat(m[1])} ጉዳይ በ${dn(m[2])} ተፈቷል${m[3] ? '። ' + m[3] : ''}`],
  [/^(HR|Finance|Management|Court|Unclear) issue taken to court(?:\. ([\s\S]*))?$/, m => `የ${cat(m[1])} ጉዳይ ወደ ፍርድ ቤት ተወስዷል${m[2] ? '። ' + m[2] : ''}`],
  [/^Court case acknowledged by (.+)$/, m => `የፍርድ ቤት ጉዳይ በ${m[1]} ተረጋግጧል`],
  [/^File added: (.+?)(?: \(to issue (\d+)\))?$/, m => `ፋይል ተጨምሯል፦ ${m[1]}${m[2] ? ' (ወደ ጉዳይ ' + m[2] + ')' : ''}`],
  [/^File removed: (.+)$/, m => `ፋይል ተወግዷል፦ ${m[1]}`],
  [/^Person added: (.+?) \((also reporting|the case is about them|involved)\)(?:: ([\s\S]*))?$/, m => `ሰው ተጨምሯል፦ ${m[1]} (${{ 'also reporting': 'ጉዳይ አቅራቢ', 'the case is about them': 'ጉዳዩ የሚመለከታቸው', involved: 'የተሳተፈ' }[m[2]]})${m[3] ? '፦ ' + m[3] : ''}`],
  [/^(.+) is not active right now$/, m => `${m[1]} አሁን ንቁ አይደለም`],
  [/^(.+) is already in this case in that role$/, m => `${m[1]} በዚህ ጉዳይ ውስጥ በዚያ ሚና አስቀድሞ አለ`],
  [/^Please choose a church from the list for (.+)$/, m => `ለ${m[1]} እባክዎ ቤተ ክርስቲያን ከዝርዝሩ ይምረጡ`],
]


// Texts with {x} blanks: the same Amharic key also matches the filled-in English text ("Showing 10 of 10").
const TEMPLATES = Object.keys(AM).filter(k => /\{\w+\}/.test(k)).sort((a, b) => b.length - a.length).map(k => {
  const names = []
  const src = k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(\w+)\}/g, (_, n) => { names.push(n); return '(.+?)' })
  return [new RegExp('^' + src + '$'), names, AM[k]]
})
function byTemplate(str) {
  for (const [re, names, val] of TEMPLATES) {
    const m = str.match(re)
    if (m) return val.replace(/\{(\w+)\}/g, (_, n) => (m[1 + names.indexOf(n)] ?? ''))
  }
  return undefined
}
// Notifications written by the server: "Urgent · case SUJ-UJ6", "The administrator marked this X issue urgent. Serve it first."
PATTERNS.push(
  [/^(.+?) · case ([A-Z0-9-]{6,8})$/, m => { const p = AM[m[1]]; return p ? `${p} · ጉዳይ ${m[2]}` : undefined }],
  [/^(.+?) marked this (.+?) issue urgent\. Serve it first\.$/, m => `${AM[m[1]] || m[1]} ይህን የ${m[2]} ጉዳይ አስቸኳይ አድርጎታል። መጀመሪያ ያስተናግዱት።`],
  [/^Case ([A-Z0-9-]{6,8}) · (.+)$/, m => `ጉዳይ ${m[1]} · ${tr(m[2])}`],
)

const STRIP_LEAD = /^[^\p{L}\p{N}“"(]+/u
const STRIP_TRAIL = /[\s→←★]+$/u

/** Translate one piece of text; returns it unchanged when there is no translation. */
export function tr(text) {
  if (getLang() !== 'am' || !text) return text
  const lead = (text.match(/^\s*/) || [''])[0]
  const trail = (text.match(/\s*$/) || [''])[0]
  const body = text.trim()
  if (!/\p{L}/u.test(body)) return text
  const sym = (body.match(STRIP_LEAD) || [''])[0]
  let core = body.slice(sym.length)
  const tail = (core.match(STRIP_TRAIL) || [''])[0]
  if (tail) core = core.slice(0, core.length - tail.length)
  const arrow = /→\s*$/.test(body) ? ' →' : /←\s*$/.test(body) ? '' : ''
  const normalized = core.replace(/\s+/g, ' ')
  let out = AM[normalized]
  if (out === undefined) out = AM[normalized + '…'] // keys that end with an ellipsis
  if (out === undefined) { for (const [re, fn] of PATTERNS) { const m = normalized.match(re); if (m) { const o = fn(m); if (o !== undefined) { out = o; break } } } }
  if (out === undefined) out = byTemplate(normalized)
  if (out === undefined) {
    const full = body.replace(/\s+/g, ' ')
    out = AM[full]
    if (out === undefined) { for (const [re, fn] of PATTERNS) { const m = full.match(re); if (m) { const o = fn(m); if (o !== undefined) { out = o; break } } } }
    if (out === undefined) out = byTemplate(full)
    if (out !== undefined) return lead + out + trail
    return text
  }
  const leftArrow = /^←/.test(body) && !sym.includes('←') ? '' : ''
  return lead + sym + out + (tail.includes('→') && !out.endsWith('→') ? ' →' : '') + leftArrow + arrow.slice(0, 0) + trail
}

/** For text built in code: t('{n} issues', { n: 3 }). The English text is the key. */
export function t(en, vars) {
  const filled = vars ? en.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? '')) : en
  return tr(filled)
}

const ATTRS = ['placeholder', 'title', 'aria-label']
const done = new WeakMap() // text node or element -> last text we wrote

function fixText(node) {
  const v = node.nodeValue
  if (done.get(node) === v) return
  const out = tr(v)
  if (out !== v) { origText.set(node, v); done.set(node, out); node.nodeValue = out }
}

/** Puts back the English the page had before it was translated (used when switching back to English). */
function restore(root) {
  if (root.nodeType === 3) { const o = origText.get(root); if (o !== undefined && root.nodeValue === done.get(root)) { root.nodeValue = o; done.delete(root) } return }
  if (root.nodeType !== 1) return
  const oa = origAttr.get(root)
  if (oa) { const key = done.get(root) || {}; for (const a of Object.keys(oa)) if (root.getAttribute(a) === key[a]) root.setAttribute(a, oa[a]); done.delete(root); origAttr.delete(root) }
  for (const c of root.childNodes) restore(c)
}
function retranslate() { if (getLang() === 'am') walk(document.body); else restore(document.body) }
const origText = new WeakMap() // text node -> the English it had before we translated it
const origAttr = new WeakMap() // element -> { attribute: English }
function fixAttrs(el) {
  for (const a of ATTRS) {
    const v = el.getAttribute?.(a)
    if (!v) continue
    const key = done.get(el) || {}
    if (key[a] === v) continue
    const out = tr(v)
    if (out !== v) { key[a] = out; done.set(el, key); origAttr.set(el, { ...(origAttr.get(el) || {}), [a]: v }); el.setAttribute(a, out) }
  }
}
function walk(root) {
  if (root.nodeType === 3) return fixText(root)
  if (root.nodeType !== 1) return
  if (root.tagName === 'SCRIPT' || root.tagName === 'STYLE' || root.tagName === 'TEXTAREA' && false) return
  fixAttrs(root)
  for (const c of root.childNodes) walk(c)
}

/** Keeps the page in Amharic as React updates it. Does nothing in English. */
export function startTranslator() {
  document.documentElement.lang = getLang() === 'am' ? 'am' : 'en'
  const run = () => walk(document.body)
  new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'characterData') fixText(m.target)
      else if (m.type === 'attributes') fixAttrs(m.target)
      else m.addedNodes.forEach(walk)
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS })
  run()
}
