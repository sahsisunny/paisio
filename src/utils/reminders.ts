import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { Language, ResolvedLanguage, resolveLanguageCode } from '../i18n';

const LEGACY_DAILY_ID = 'paisio_daily_expense_reminder';
const WEEKLY_REMINDER_PREFIX = 'paisio_daily_expense_reminder_d';
const ANDROID_CHANNEL_ID = 'daily-reminder';

export interface ReminderCopy {
  title: string;
  body: string;
}

const EN_MESSAGES: ReminderCopy[] = [
  {
    title: 'Quick money check-in',
    body: 'Did your wallet go on a secret adventure today? Log it in 10 seconds.',
  },
  {
    title: 'Where did the money go?',
    body: 'Before you forget that random snack or coffee, drop it into Paisio.',
  },
  {
    title: '10-second ledger wrap-up',
    body: 'Your future self loves a clean balance sheet. Add today’s spends!',
  },
  {
    title: 'Chai, cab, or impulse buy?',
    body: 'No judgment here — just log today’s expenses before bed.',
  },
  {
    title: 'End-of-day vibe check',
    body: 'UPI apps never forget, and neither should your ledger. Quick log?',
  },
  {
    title: 'Small spends add up fast',
    body: 'Catch today’s sneaky expenses before they vanish from memory.',
  },
  {
    title: 'Close the day strong',
    body: 'Spent 0 today? Respect. Spent something? Log it real quick.',
  },
];

const LOCALIZED_REMINDERS: Record<ResolvedLanguage, ReminderCopy[]> = {
  en: EN_MESSAGES,
  hi: [
    { title: 'आज का हिसाब?', body: 'क्या आज जेब ने कोई सीक्रेट ट्रिप की? 10 सेकंड में लिख लें!' },
    { title: 'पैसे कहाँ गए?', body: 'चाय, कॉफ़ी या स्नैक भूलने से पहले Paisio में दर्ज करें।' },
    { title: '10 सेकंड का हिसाब-किताब', body: 'कल पछताने से अच्छा है आज ही खर्च लिख लें।' },
    { title: 'चाय, कैब या ऑनलाइन शॉपिंग?', body: 'कोई जजमेंट नहीं — बस सोने से पहले आज के खर्च जोड़ लें।' },
    { title: 'दिन का आखिरी चेक-इन', body: 'छोटे-छोटे खर्च जल्दी जुड़ते हैं — एक झटके में नोट कर लें।' },
    { title: 'ज़ीरो खर्च? शानदार!', body: 'कुछ खर्च किया हो तो अभी Paisio में फटाफट एंट्री कर दें।' },
    { title: 'स्मार्ट बजट आदत', body: 'आज के 10 सेकंड, महीने के अंत में पूरी शांति।' },
  ],
  mr: [
    { title: 'आजचा हिशोब झाला का?', body: 'चहा, रिक्षा किंवा अचानक झालेला खर्च विसरण्याआधी नोंदवा.' },
    { title: 'पैसे कुठे गेले?', body: 'आजचा छोटासाही खर्च Paisio मध्ये १० सेकंदात लिहा.' },
    { title: 'दिवसाचा शेवटचा चेक-इन', body: 'भविष्यातील शांततेसाठी आजचा हिशोब आत्ताच पूर्ण करा.' },
    { title: 'शून्य खर्च? मस्तच!', body: 'काही खर्च झाला असेल तर झोपण्याआधी पटकन नोंदवून घ्या.' },
    { title: 'छोटे खर्च पटकन वाढतात', body: 'आजचे खर्च स्मृतीतून गायब होण्याआधी Paisio उघडा.' },
    { title: '१० सेकंदांची चांगली सवय', body: 'खिशाला विचारण्यापेक्षा आजच बहीखातं स्वच्छ ठेवा.' },
    { title: 'आजचा खर्च अपडेट करा', body: 'एक टॅप आणि आजचा संपूर्ण हिशोब तयार!' },
  ],
  ta: [
    { title: 'இன்றைய கணக்கு முடிந்ததா?', body: 'டீ, ஸ்நாக்ஸ் அல்லது ஆட்டோ செலவை மறக்கும் முன் பதிவிடுங்கள்.' },
    { title: 'பணம் எங்கே போனது?', body: '10 வினாடிகளில் இன்றைய செலவை Paisio-வில் சேர்க்கவும்.' },
    { title: 'இன்றைய இறுதி சரிபார்ப்பு', body: 'சிறிய செலவுகள் சீக்கிரம் சேரும் — தூங்கும் முன் பதிவு செய்யுங்கள்.' },
    { title: 'இன்று செலவே இல்லையா? சூப்பர்!', body: 'ஏதேனும் செலவு இருந்தால் உடனே பதிவிடுங்கள்.' },
    { title: 'ஸ்மார்ட் பட்ஜெட் பழக்கம்', body: 'இன்று 10 வினாடி, மாத இறுதியில் முழு நிம்மதி.' },
    { title: 'பாக்கெட் ரகசியம் வேண்டாம்', body: 'இன்றைய வருமானம் அல்லது செலவை Paisio-வில் சேமியுங்கள்.' },
    { title: 'இன்றைய கணக்கை முடியுங்கள்', body: 'ஒரே தட்டில் இன்றைய லெட்ஜரை தெளிவாக வையுங்கள்.' },
  ],
  te: [
    { title: 'ఈరోజు ఖర్చు రాశారా?', body: 'టీ, స్నాక్స్ లేదా ఆటో ఖర్చు మర్చిపోకముందే నమోదు చేయండి.' },
    { title: 'డబ్బులు ఎక్కడికి వెళ్లాయి?', body: 'కేవలం 10 సెకన్లలో ఈరోజు ఖర్చును Paisioలో యాడ్ చేయండి.' },
    { title: 'రోజువారీ లెక్క సమయం', body: 'చిన్న ఖర్చులు త్వరగా పెరుగుతాయి — పడుకునే ముందు రాసుకోండి.' },
    { title: 'ఈరోజు సున్నా ఖర్చా? సూపర్!', body: 'ఏదైనా ఖర్చు చేసి ఉంటే వెంటనే ఎంట్రీ చేయండి.' },
    { title: 'స్మార్ట్ బడ్జెట్ అలవాటు', body: 'ఈరోజు 10 సెకన్లు, నెల చివర్లో పూర్తి ప్రశాంతత.' },
    { title: 'మీ వాలెట్ అడుగుతోంది!', body: 'ఈరోజు లావాదేవీలను Paisioలో అప్‌డేట్ చేయండి.' },
    { title: 'రోజుని క్లీన్‌గా ముగించండి', body: 'ఒక్క ట్యాప్‌తో ఈరోజు లెడ్జర్‌ను సరిచేయండి.' },
  ],
  bn: [
    { title: 'আজকের হিসাব হয়েছে?', body: 'চা, নাশতা বা হঠাৎ কোনো খরচ ভুলে যাওয়ার আগে লিখে রাখুন।' },
    { title: 'টাকা কোথায় গেল?', body: 'মাত্র ১০ সেকেন্ডে আজকের খরচ Paisio-তে যোগ করুন।' },
    { title: 'দিনের শেষ চেক-ইন', body: 'ছোট ছোট খরচ দ্রুত জমে — ঘুমানোর আগে এন্ট্রি করে নিন।' },
    { title: 'আজ শূন্য খরচ? দারুণ!', body: 'কিছু খরচ হয়ে থাকলে এখনই ঝটপট লিখে ফেলুন।' },
    { title: 'স্মার্ট বাজেট অভ্যাস', body: 'আজকের ১০ সেকেন্ড, মাস শেষে পুরো স্বস্তি।' },
    { title: 'পকেট কি গোপন ট্রিপ দিল?', body: 'আজকের সব লেনদেন Paisio-তে পরিষ্কার রাখুন।' },
    { title: 'এক ট্যাপেই হিসাব শেষ', body: 'আজকের আয় বা ব্যয় এখনই লগ করুন।' },
  ],
  gu: [
    { title: 'આજનો હિસાબ થયો?', body: 'ચા, નાસ્તો કે અચાનક થયેલો ખર્ચ ભૂલી જાઓ તે પહેલાં લખી લો.' },
    { title: 'પૈસા ક્યાં ગયા?', body: 'ફક્ત ૧૦ સેકન્ડમાં આજનો ખર્ચ Paisio માં ઉમેરો.' },
    { title: 'દિવસનો છેલ્લો ચેક-ઇન', body: 'નાના ખર્ચ જલ્દી વધી જાય છે — સૂતા પહેલાં નોંધી લો.' },
    { title: 'આજે શૂન્ય ખર્ચ? વાહ!', body: 'કંઈ ખર્ચ કર્યો હોય તો હમણાં જ ફટાફટ લખી લો.' },
    { title: 'સ્માર્ટ બજેટ ટેવ', body: 'આજની ૧૦ સેકન્ડ, મહિનાના અંતે પૂરી શાંતિ.' },
    { title: 'ખિસ્સાની વાત નોંધી લો', body: 'આજના બધા વ્યવહારો Paisio માં ચોખ્ખા રાખો.' },
    { title: 'એક ટૅપમાં આજનો હિસાબ', body: 'આજની આવક કે ખર્ચ હમણાં જ લૉગ કરો.' },
  ],
  kn: [
    { title: 'ಇಂದಿನ ಲೆಕ್ಕ ಬರೆದಿರಾ?', body: 'ಚಹಾ, ತಿಂಡಿ ಅಥವಾ ಸಣ್ಣ ಖರ್ಚನ್ನು ಮರೆಯುವ ಮೊದಲು ದಾಖಲಿಸಿ.' },
    { title: 'ಹಣ ಎಲ್ಲಿ ಹೋಯಿತು?', body: 'ಕೇವಲ 10 ಸೆಕೆಂಡುಗಳಲ್ಲಿ ಇಂದಿನ ಖರ್ಚನ್ನು Paisio ನಲ್ಲಿ ಸೇರಿಸಿ.' },
    { title: 'ದಿನದ ಕೊನೆಯ ಪರಿಶೀಲನೆ', body: 'ಸಣ್ಣ ಖರ್ಚುಗಳು ಬೇಗ ಸೇರುತ್ತವೆ — ಮಲಗುವ ಮೊದಲು ಬರೆಯಿರಿ.' },
    { title: 'ಇಂದು ಶೂನ್ಯ ಖರ್ಚೇ? ಭಲೇ!', body: 'ಏನಾದರೂ ಖರ್ಚು ಮಾಡಿದ್ದರೆ ಈಗಲೇ ತ್ವರಿತವಾಗಿ ನಮೂದಿಸಿ.' },
    { title: 'ಸ್ಮಾರ್ಟ್ ಬಜೆಟ್ ಅಭ್ಯಾಸ', body: 'ಇಂದಿನ 10 ಸೆಕೆಂಡ್, ತಿಂಗಳ ಕೊನೆಯಲ್ಲಿ ನೆಮ್ಮದಿ.' },
    { title: 'ನಿಮ್ಮ ವಾಲೆಟ್ ಕಾಯುತ್ತಿದೆ', body: 'ಇಂದಿನ ಎಲ್ಲಾ ವಹಿವಾಟುಗಳನ್ನು Paisio ನಲ್ಲಿ ಸ್ವಚ್ಛವಾಗಿಡಿ.' },
    { title: 'ಒಂದೇ ಟ್ಯಾಪ್‌ನಲ್ಲಿ ಲೆಕ್ಕ', body: 'ಇಂದಿನ ಖರ್ಚು ಅಥವಾ ಆದಾಯವನ್ನು ಈಗಲೇ ಲಾಗ್ ಮಾಡಿ.' },
  ],
  ml: [
    { title: 'ഇന്നത്തെ കണക്ക് എഴുതിയോ?', body: 'ചായയോ ചെറുചെലവുകളോ മറക്കുന്നതിന് മുമ്പ് രേഖപ്പെടുത്തൂ.' },
    { title: 'പണം എവിടെ പോയി?', body: 'വെറും 10 സെക്കൻഡിൽ ഇന്നത്തെ ചെലവ് Paisio-ൽ ചേർക്കൂ.' },
    { title: 'ദിവസത്തെ അവസാന ചെക്ക്-ഇൻ', body: 'ചെറിയ ചെലവുകൾ വേഗം കൂടും — ഉറങ്ങുന്നതിന് മുമ്പ് എഴുതൂ.' },
    { title: 'ഇന്ന് പൂജ്യം ചെലവാണോ? അടിപൊളി!', body: 'എന്തെങ്കിലും ചെലവാക്കിയെങ്കിൽ ഇപ്പോൾ തന്നെ ലോഗ് ചെയ്യൂ.' },
    { title: 'സ്മാർട്ട് ബജറ്റ് ശീലം', body: 'ഇന്നത്തെ 10 സെക്കൻഡ്, മാസാവസാനം സമാധാനം.' },
    { title: 'വാലറ്റ് വിളിക്കുന്നു!', body: 'ഇന്നത്തെ ഇടപാടുകൾ Paisio-ൽ വൃത്തിയായി സൂക്ഷിക്കൂ.' },
    { title: 'ഒരു ടാപ്പിൽ ഇന്നത്തെ കണക്ക്', body: 'ഇന്നത്തെ വരവോ ചെലവോ ഇപ്പോൾ ചേർക്കൂ.' },
  ],
  pa: [
    { title: 'ਅੱਜ ਦਾ ਹਿਸਾਬ ਹੋਇਆ?', body: 'ਚਾਹ, ਸਨੈਕ ਜਾਂ ਅਚਾਨਕ ਖਰਚ ਭੁੱਲਣ ਤੋਂ ਪਹਿਲਾਂ ਲਿਖ ਲਓ।' },
    { title: 'ਪੈਸੇ ਕਿੱਥੇ ਗਏ?', body: 'ਸਿਰਫ਼ 10 ਸਕਿੰਟਾਂ ਵਿੱਚ ਅੱਜ ਦਾ ਖਰਚ Paisio ਵਿੱਚ ਦਰਜ ਕਰੋ।' },
    { title: 'ਦਿਨ ਦਾ ਆਖਰੀ ਚੈੱਕ-ਇਨ', body: 'ਛੋਟੇ ਖਰਚ ਜਲਦੀ ਜੁੜਦੇ ਹਨ — ਸੌਣ ਤੋਂ ਪਹਿਲਾਂ ਨੋਟ ਕਰ ਲਓ।' },
    { title: 'ਅੱਜ ਜ਼ੀਰੋ ਖਰਚ? ਕਮਾਲ!', body: 'ਜੇ ਕੁਝ ਖਰਚ ਕੀਤਾ ਹੈ ਤਾਂ ਹੁਣੇ ਫਟਾਫਟ ਲਿਖ ਲਓ।' },
    { title: 'ਸਮਾਰਟ ਬਜਟ ਆਦਤ', body: 'ਅੱਜ ਦੇ 10 ਸਕਿੰਟ, ਮਹੀਨੇ ਦੇ ਅੰਤ ਵਿੱਚ ਪੂਰੀ ਸ਼ਾਂਤੀ।' },
    { title: 'ਜੇਬ ਦਾ ਹਿਸਾਬ ਸਾਫ਼ ਰੱਖੋ', body: 'ਅੱਜ ਦੇ ਸਾਰੇ ਲੈਣ-ਦੇਣ Paisio ਵਿੱਚ ਅੱਪਡੇਟ ਕਰੋ।' },
    { title: 'ਇੱਕ ਟੈਪ ਵਿੱਚ ਹਿਸਾਬ', body: 'ਅੱਜ ਦੀ ਆਮਦਨ ਜਾਂ ਖਰਚ ਹੁਣੇ ਲੌਗ ਕਰੋ।' },
  ],
  or: [
    { title: 'ଆଜିର ହିସାବ ଲେଖିଲେ କି?', body: 'ଚା, ଜଳଖିଆ କିମ୍ବା ହଠାତ୍ ଖର୍ଚ୍ଚ ଭୁଲିବା ଆଗରୁ ଲେଖିନିଅନ୍ତୁ।' },
    { title: 'ଟଙ୍କା କୁଆଡ଼େ ଗଲା?', body: 'ମାତ୍ର ୧୦ ସେକେଣ୍ଡରେ ଆଜିର ଖର୍ଚ୍ଚ Paisio ରେ ଯୋଡ଼ନ୍ତୁ।' },
    { title: 'ଦିନର ଶେଷ ଯାଞ୍ଚ', body: 'ଛୋଟ ଖର୍ଚ୍ଚ ଶୀଘ୍ର ବଢ଼େ — ଶୋଇବା ଆଗରୁ ନୋଟ୍ କରନ୍ତୁ।' },
    { title: 'ଆଜି ଶୂନ୍ୟ ଖର୍ଚ୍ଚ? ବଢ଼ିଆ!', body: 'କିଛି ଖର୍ଚ୍ଚ କରିଥିଲେ ଏବେ ହିଁ ଝଟପଟ ଲେଖିନିଅନ୍ତୁ।' },
    { title: 'ସ୍ମାର୍ଟ ବଜେଟ୍ ଅଭ୍ୟାସ', body: 'ଆଜିର ୧୦ ସେକେଣ୍ଡ, ମାସ ଶେଷରେ ଶାନ୍ତି।' },
    { title: 'ଆପଣଙ୍କ ୱାଲେଟ୍ ଡାକୁଛି', body: 'ଆଜିର କାରବାର Paisio ରେ ସଫା ରଖନ୍ତୁ।' },
    { title: 'ଗୋଟିଏ ଟ୍ୟାପ୍‌ରେ ହିସାବ', body: 'ଆଜିର ଆୟ ବା ଖର୍ଚ୍ଚ ଏବେ ଲଗ୍ କରନ୍ତୁ।' },
  ],
  ur: [
    { title: 'آج کا حساب لکھا؟', body: 'چائے، اسنیکس یا اچانک خرچ بھولنے سے پہلے درج کر لیں۔' },
    { title: 'پیسے کہاں گئے؟', body: 'صرف 10 سیکنڈ میں آج کے اخراجات Paisio میں شامل کریں۔' },
    { title: 'دن کا آخری چیک اِن', body: 'چھوٹے اخراجات جلدی جمع ہوتے ہیں — سونے سے پہلے نوٹ کر لیں۔' },
    { title: 'آج صفر خرچ؟ زبردست!', body: 'اگر کچھ خرچ کیا ہے تو ابھی جھٹ پٹ لکھ لیں۔' },
    { title: 'اسمارٹ بجٹ عادت', body: 'آج کے 10 سیکنڈ، مہینے کے آخر میں مکمل سکون۔' },
    { title: 'والٹ کا حساب صاف رکھیں', body: 'آج کے تمام لین دین Paisio میں اپ ڈیٹ کریں۔' },
    { title: 'ایک ٹیپ میں روزانہ حساب', body: 'آج کی آمدنی یا خرچ ابھی لاگ کریں۔' },
  ],
  es: [
    { title: '¿A dónde fue el dinero?', body: 'Antes de olvidar ese café o antojo, regístralo en Paisio en 10 segundos.' },
    { title: 'Chequeo nocturno rápido', body: '¿Tu cartera tuvo una aventura hoy? Anota tus gastos antes de dormir.' },
    { title: 'Cierre del día en 10 s', body: 'Tu yo del futuro agradece un balance limpio. ¡Agrega los gastos de hoy!' },
    { title: '¿Gastaste 0 hoy? ¡Crack!', body: 'Si gastaste algo, regístralo rápido en Paisio.' },
    { title: 'Los gastos hormiga suman', body: 'Atrapa los pequeños gastos de hoy antes de que se borren de tu mente.' },
    { title: 'Café, taxi o capricho', body: 'Sin juicios — solo anota tus gastos del día en segundos.' },
    { title: 'Hábito financiero fácil', body: 'Un toque hoy evita adivinar mañana.' },
  ],
  fr: [
    { title: 'Où est passé l’argent ?', body: 'Avant d’oublier ce café ou ce snack, note-le dans Paisio en 10 secondes.' },
    { title: 'Petit point du soir', body: 'Ton portefeuille a fait des folies aujourd’hui ? Enregistre tes dépenses !' },
    { title: 'Bilan express en 10 s', body: 'Ton futur toi adore les comptes clairs. Ajoute tes dépenses du jour !' },
    { title: '0 dépense aujourd’hui ? Bravo !', body: 'Sinon, note vite tes achats avant de dormir.' },
    { title: 'Les petits achats s’additionnent', body: 'Attrape les dépenses discrètes du jour avant qu’elles s’envolent.' },
    { title: 'Café, taxi ou coup de cœur ?', body: 'Aucun jugement — juste un suivi rapide dans Paisio.' },
    { title: 'Réflexe budget malin', body: 'Un geste maintenant, zéro prise de tête plus tard.' },
  ],
  de: [
    { title: 'Wo ist das Geld geblieben?', body: 'Bevor du den Kaffee oder Snack vergisst, trag ihn kurz in Paisio ein.' },
    { title: 'Kurzer Abend-Check', body: 'War dein Portemonnaie heute heimlich unterwegs? Logge es in 10 Sekunden.' },
    { title: '10-Sekunden-Kassensturz', body: 'Dein Zukunfts-Ich liebt saubere Zahlen. Heutige Ausgaben eintragen!' },
    { title: 'Heute 0 ausgegeben? Stark!', body: 'Falls doch, trag es schnell vor dem Schlafen ein.' },
    { title: 'Kleinvieh macht auch Mist', body: 'Schnapp dir die kleinen Ausgaben von heute, bevor sie verblassen.' },
    { title: 'Kaffee, Bahn oder Spontankauf?', body: 'Kein Urteil — einfach kurz in Paisio festhalten.' },
    { title: 'Smarte Finanz-Routine', body: '10 Sekunden heute sparen dir langes Rätseln am Monatsende.' },
  ],
  pt: [
    { title: 'Para onde foi o dinheiro?', body: 'Antes de esquecer aquele café ou lanche, anote no Paisio em 10 segundos.' },
    { title: 'Check-in rápido da noite', body: 'Sua carteira aprontou hoje? Registre seus gastos antes de dormir.' },
    { title: 'Resumo do dia em 10 s', body: 'Seu eu do futuro agradece um extrato limpo. Adicione os gastos de hoje!' },
    { title: 'Gastou 0 hoje? Mandou bem!', body: 'Se gastou algo, registre rapidinho no Paisio.' },
    { title: 'Pequenos gastos somam rápido', body: 'Pegue os gastos escondidos de hoje antes que sumam da memória.' },
    { title: 'Café, corrida ou mimo?', body: 'Sem julgamentos — só anote os gastos do dia.' },
    { title: 'Hábito financeiro leve', body: 'Um toque agora evita mistério no fim do mês.' },
  ],
  ar: [
    { title: 'أين ذهبت النقود اليوم؟', body: 'قبل أن تنسى تلك القهوة أو الوجبة الخفيفة، سجلها في Paisio خلال 10 ثوانٍ.' },
    { title: 'مراجعة سريعة آخر اليوم', body: 'هل قامت محفظتك بمغامرة سرية اليوم؟ سجل مصاريفك قبل النوم.' },
    { title: 'تحديث اليوم في 10 ثوانٍ', body: 'مستقبلك يحب الحسابات المرتبة — أضف مصاريف اليوم الآن!' },
    { title: 'صفـر مصاريف اليوم؟ رائع!', body: 'وإن أنفقت شيئاً، سجله سريعاً في Paisio.' },
    { title: 'المصاريف الصغيرة تتراكم', body: 'التقط مصاريف اليوم قبل أن تختفي من الذاكرة.' },
    { title: 'قهوة، مشوار، أم تسوق سريع؟', body: 'بدون أحكام — فقط دوّن مصاريف اليوم.' },
    { title: 'عادة مالية ذكية', body: 'ضغطة واحدة الآن توفر عليك الحيرة نهاية الشهر.' },
  ],
  zh: [
    { title: '今天的钱花哪儿了？', body: '趁还没忘记那杯咖啡或零食，10秒钟记进 Paisio 吧。' },
    { title: '睡前10秒记一笔', body: '钱包今天是不是偷偷出门探险了？睡前记录一下！' },
    { title: '今日账单快速收尾', body: '未来的你会感谢现在清晰的账本，快来记一笔！' },
    { title: '今天花了0元？太强了！', body: '如果有消费，现在顺手记进 Paisio 吧。' },
    { title: '小钱不记会悄悄溜走', body: '趁记忆还热乎，把今天的零碎花销记下来。' },
    { title: '奶茶、打车还是剁手？', body: '不评判，只记账——轻松管理每一天。' },
    { title: '轻松记账好习惯', body: '现在花10秒，月底少猜10分钟。' },
  ],
  ja: [
    { title: '今日のお金はどこへ？', body: 'コーヒーやちょっとしたおやつを忘れる前に、10秒でPaisioに記録！' },
    { title: '寝る前の10秒家計チェック', body: 'お財布が今日こっそり冒険していませんか？サッと記録しましょう。' },
    { title: '1日の締めくくりログ', body: '未来の自分はきれいな家計簿が大好き。今日の支出を追加！' },
    { title: '今日は0円？ナイス！', body: '使った分があれば、寝る前にサクッと入力しておきましょう。' },
    { title: '小さな出費も積もれば山', body: '記憶から消える前に今日の細かい出費をキャッチ。' },
    { title: 'カフェ、移動、ついでの買い物？', body: '気にせず記録だけ。Paisioでスッキリ管理！' },
    { title: 'ラクに続く家計習慣', body: '今のワンタップが、月末の安心につながります。' },
  ],
  ko: [
    { title: '오늘 돈이 어디로 갔을까?', body: '커피나 간식을 잊어버리기 전에 10초 만에 Paisio에 기록하세요.' },
    { title: '잠들기 전 10초 가계부', body: '오늘 지갑이 몰래 외출했나요? 자기 전에 지출을 남겨보세요!' },
    { title: '하루 마무리 기록 타임', body: '미래의 내가 깔끔한 장부를 좋아할 거예요. 오늘 지출 추가!' },
    { title: '오늘 0원 썼나요? 리스펙!', body: '쓴 돈이 있다면 지금 바로 가볍게 기록해 보세요.' },
    { title: '작은 지출이 금방 쌓여요', body: '기억에서 사라지기 전에 오늘의 소소한 소비를 잡아내세요.' },
    { title: '커피, 택시, 아니면 충동구매?', body: '부담 없이 오늘의 지출만 쏙 남겨보세요.' },
    { title: '쉬운 돈 관리 습관', body: '지금 10초가 월말의 여유를 만듭니다.' },
  ],
  ru: [
    { title: 'Куда ушли деньги?', body: 'Пока не забыли про кофе или перекус, запишите в Paisio за 10 секунд.' },
    { title: 'Вечерняя проверка бюджета', body: 'Кошелёк сегодня тайно гулял? Зафиксируйте траты перед сном.' },
    { title: 'Итоги дня за 10 секунд', body: 'Будущий вы скажет спасибо за чистый баланс. Добавьте траты!' },
    { title: 'Потратили 0 сегодня? Респект!', body: 'А если были покупки — быстро занесите их в Paisio.' },
    { title: 'Мелкие траты быстро растут', body: 'Поймайте сегодняшние расходы, пока они не выветрились из памяти.' },
    { title: 'Кофе, такси или спонтанная покупка?', body: 'Без осуждения — просто запишите траты за день.' },
    { title: 'Полезная финансовая привычка', body: 'Один тап сейчас сэкономит гадания в конце месяца.' },
  ],
  id: [
    { title: 'Uangnya ke mana hari ini?', body: 'Sebelum lupa jajan atau ngopi tadi, catat di Paisio dalam 10 detik.' },
    { title: 'Cek cepat sebelum tidur', body: 'Dompetmu jalan-jalan diam-diam hari ini? Yuk catat pengeluarannya.' },
    { title: 'Tutup hari dengan rapi', body: 'Dirimu di masa depan suka catatan rapi. Tambah transaksi hari ini!' },
    { title: 'Pengeluaran 0 hari ini? Keren!', body: 'Kalau ada yang keluar, langsung catat sebentar di Paisio.' },
    { title: 'Jajan kecil cepat menumpuk', body: 'Tangkap pengeluaran kecil hari ini sebelum hilang dari ingatan.' },
    { title: 'Kopi, ojol, atau belanja dadakan?', body: 'Santai aja — cukup catat pengeluaran hari ini.' },
    { title: 'Kebiasaan finansial simpel', body: '10 detik sekarang bikin akhir bulan jauh lebih tenang.' },
  ],
  it: [
    { title: 'Dove sono finiti i soldi?', body: 'Prima di scordare quel caffè o snack, segnalo su Paisio in 10 secondi.' },
    { title: 'Check-in veloce della sera', body: 'Il portafoglio ha fatto una scappatella oggi? Registra le spese!' },
    { title: 'Chiusura del giorno in 10 s', body: 'Il te del futuro ama i conti in ordine. Aggiungi le spese di oggi!' },
    { title: 'Speso 0 oggi? Grande!', body: 'Se hai speso qualcosa, annotalo al volo su Paisio.' },
    { title: 'Le piccole spese si sommano', body: 'Cattura le spese di oggi prima che svaniscano dalla memoria.' },
    { title: 'Caffè, taxi o sfizio?', body: 'Nessun giudizio — solo una nota veloce prima di dormire.' },
    { title: 'Abitudine smart', body: 'Un tocco ora ti risparmia dubbi a fine mese.' },
  ],
  tr: [
    { title: 'Paralar nereye gitti?', body: 'O kahveyi veya atıştırmalığı unutmadan 10 saniyede Paisio’ya ekle.' },
    { title: 'Akşam hızlı bütçe kontrolü', body: 'Cüzdanın bugün gizli bir maceraya mı çıktı? Uyumadan kaydet.' },
    { title: '10 saniyede gün sonu', body: 'Gelecekteki sen temiz hesapları sever. Bugünkü harcamaları ekle!' },
    { title: 'Bugün 0 harcama mı? Süper!', body: 'Harcama yaptıysan hemen Paisio’ya kısaca not düş.' },
    { title: 'Küçük harcamalar hızlı birikir', body: 'Hafızadan silinmeden bugünün ufak harcamalarını yakala.' },
    { title: 'Kahve, taksi ya da ani alışveriş?', body: 'Yargılama yok — sadece günün harcamalarını kaydet.' },
    { title: 'Zahmetsiz para alışkanlığı', body: 'Şimdi 10 saniye, ay sonunda tam huzur.' },
  ],
};

function shuffleCopy<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function parseHHMM(hhmm: string): { hour: number; minute: number } {
  const m = /^(\d{1,2}):(\d{2})$/.exec((hhmm || '').trim());
  if (!m) return { hour: 21, minute: 0 };
  const hour = Math.min(23, Math.max(0, Number(m[1])));
  const minute = Math.min(59, Math.max(0, Number(m[2])));
  return { hour, minute };
}

async function cancelExistingReminders(): Promise<void> {
  const ids = [
    LEGACY_DAILY_ID,
    ...Array.from({ length: 7 }, (_, idx) => `${WEEKLY_REMINDER_PREFIX}${idx + 1}`),
  ];
  await Promise.all(
    ids.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {}))
  );
}

/**
 * Schedules 7 rotating daily end-of-day expense reminders (one per weekday) in the user's
 * selected language with clean, witty, randomized copy so every day feels fresh.
 * Returns false only if the user denied notification permissions when enabling.
 */
export async function syncDailyExpenseReminder(
  enabled: boolean,
  timeHHMM: string,
  language: Language = 'system'
): Promise<boolean> {
  if (Platform.OS === 'web') return true;

  await cancelExistingReminders();
  if (!enabled) return true;

  try {
    const current = await Notifications.getPermissionsAsync();
    let finalStatus = current.status;
    if (finalStatus !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowBadge: true, allowSound: true },
      });
      finalStatus = requested.status;
    }
    if (finalStatus !== 'granted') return false;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
        name: 'Daily Expense Reminder',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }

    const resolvedLang = resolveLanguageCode(language);
    const pool = LOCALIZED_REMINDERS[resolvedLang] ?? EN_MESSAGES;
    const { hour, minute } = parseHHMM(timeHHMM);
    const picked = shuffleCopy(pool).slice(0, 7);

    await Promise.all(
      picked.map((msg, idx) =>
        Notifications.scheduleNotificationAsync({
          identifier: `${WEEKLY_REMINDER_PREFIX}${idx + 1}`,
          content: {
            title: msg.title,
            body: msg.body,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
            weekday: idx + 1, // 1 = Sunday .. 7 = Saturday
            hour,
            minute,
            ...(Platform.OS === 'android' ? { channelId: ANDROID_CHANNEL_ID } : {}),
          },
        })
      )
    );
    return true;
  } catch {
    return false;
  }
}
