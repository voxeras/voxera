export type EmailLocale =
  | 'en'
  | 'hi'
  | 'es'
  | 'pt'
  | 'fr'
  | 'ta'
  | 'te'
  | 'gu'
  | 'bn'
  | 'ml'
  | 'or'
  | 'kn';

type EmailCopy = {
  verifySubject: string;
  verifyTitle: (name: string) => string;
  verifyBody: string;
  verifyAction: string;
  verifyFoot: string;
  resetSubject: string;
  resetTitle: string;
  resetHello: (name: string) => string;
  resetBody: string;
  resetAction: string;
  resetFoot: string;
  inviteSubject: (org: string) => string;
  inviteTitle: (org: string) => string;
  inviteBody: (inviter: string, org: string, role: string) => string;
  inviteAction: string;
  inviteFoot: string;
};

const en: EmailCopy = {
  verifySubject: 'Verify your Voxera account',
  verifyTitle: (name) => `Welcome to Voxera, ${name}!`,
  verifyBody: 'Please verify your email address to activate your account and start managing your social channels.',
  verifyAction: 'Verify email address',
  verifyFoot: 'This link expires in 24 hours. If you did not create a Voxera account, you can ignore this email.',
  resetSubject: 'Reset your Voxera password',
  resetTitle: 'Password reset request',
  resetHello: (name) => `Hello ${name},`,
  resetBody: 'We received a request to reset the password for your Voxera account.',
  resetAction: 'Reset password',
  resetFoot: 'This link is single-use and expires in 1 hour. If you did not request a reset, your account is still secure.',
  inviteSubject: (org) => `You've been invited to join ${org} on Voxera`,
  inviteTitle: (org) => `Join ${org} on Voxera`,
  inviteBody: (inviter, org, role) => `${inviter} invited you to collaborate in ${org} as a ${role}.`,
  inviteAction: 'Accept invitation',
  inviteFoot: 'This invitation expires in 7 days.',
};

const copies: Record<EmailLocale, EmailCopy> = {
  en,
  hi: {
    ...en,
    verifySubject: 'अपना Voxera खाता सत्यापित करें',
    verifyTitle: (name) => `Voxera में आपका स्वागत है, ${name}!`,
    verifyBody: 'खाता सक्रिय करने और अपने सोशल चैनल प्रबंधित करने के लिए अपना ईमेल सत्यापित करें।',
    verifyAction: 'ईमेल सत्यापित करें',
    verifyFoot: 'यह लिंक 24 घंटे में समाप्त हो जाएगा। यदि आपने खाता नहीं बनाया, तो इस ईमेल को अनदेखा करें।',
    resetSubject: 'अपना Voxera पासवर्ड रीसेट करें',
    resetTitle: 'पासवर्ड रीसेट अनुरोध',
    resetHello: (name) => `नमस्ते ${name},`,
    resetBody: 'हमें आपके Voxera खाते का पासवर्ड रीसेट करने का अनुरोध मिला है।',
    resetAction: 'पासवर्ड रीसेट करें',
    resetFoot: 'यह लिंक एक बार उपयोग होता है और 1 घंटे में समाप्त हो जाता है।',
    inviteSubject: (org) => `आपको Voxera पर ${org} में आमंत्रित किया गया है`,
    inviteTitle: (org) => `Voxera पर ${org} से जुड़ें`,
    inviteBody: (inviter, org, role) => `${inviter} ने आपको ${org} में ${role} के रूप में सहयोग के लिए आमंत्रित किया है।`,
    inviteAction: 'आमंत्रण स्वीकार करें',
    inviteFoot: 'यह आमंत्रण 7 दिनों में समाप्त हो जाएगा।',
  },
  es: {
    ...en,
    verifySubject: 'Verifica tu cuenta de Voxera',
    verifyTitle: (name) => `Bienvenido a Voxera, ${name}`,
    verifyBody: 'Verifica tu correo para activar la cuenta y gestionar tus canales sociales.',
    verifyAction: 'Verificar correo',
    verifyFoot: 'Este enlace caduca en 24 horas. Si no creaste una cuenta, ignora este mensaje.',
    resetSubject: 'Restablece tu contraseña de Voxera',
    resetTitle: 'Solicitud de restablecimiento',
    resetHello: (name) => `Hola ${name},`,
    resetBody: 'Recibimos una solicitud para restablecer la contraseña de tu cuenta de Voxera.',
    resetAction: 'Restablecer contraseña',
    resetFoot: 'Este enlace es de un solo uso y caduca en 1 hora.',
    inviteSubject: (org) => `Te invitaron a unirte a ${org} en Voxera`,
    inviteTitle: (org) => `Únete a ${org} en Voxera`,
    inviteBody: (inviter, org, role) => `${inviter} te invitó a colaborar en ${org} como ${role}.`,
    inviteAction: 'Aceptar invitación',
    inviteFoot: 'Esta invitación caduca en 7 días.',
  },
  pt: {
    ...en,
    verifySubject: 'Verifique sua conta Voxera',
    verifyTitle: (name) => `Bem-vindo à Voxera, ${name}`,
    verifyBody: 'Verifique seu e-mail para ativar a conta e gerenciar seus canais sociais.',
    verifyAction: 'Verificar e-mail',
    verifyFoot: 'Este link expira em 24 horas. Se você não criou uma conta, ignore este e-mail.',
    resetSubject: 'Redefina sua senha da Voxera',
    resetTitle: 'Pedido de redefinição de senha',
    resetHello: (name) => `Olá ${name},`,
    resetBody: 'Recebemos um pedido para redefinir a senha da sua conta Voxera.',
    resetAction: 'Redefinir senha',
    resetFoot: 'Este link é de uso único e expira em 1 hora.',
    inviteSubject: (org) => `Você foi convidado para ${org} na Voxera`,
    inviteTitle: (org) => `Entre em ${org} na Voxera`,
    inviteBody: (inviter, org, role) => `${inviter} convidou você para colaborar em ${org} como ${role}.`,
    inviteAction: 'Aceitar convite',
    inviteFoot: 'Este convite expira em 7 dias.',
  },
  fr: {
    ...en,
    verifySubject: 'Vérifiez votre compte Voxera',
    verifyTitle: (name) => `Bienvenue sur Voxera, ${name}`,
    verifyBody: 'Vérifiez votre e-mail pour activer le compte et gérer vos réseaux sociaux.',
    verifyAction: 'Vérifier l’e-mail',
    verifyFoot: 'Ce lien expire dans 24 heures. Si vous n’avez pas créé de compte, ignorez ce message.',
    resetSubject: 'Réinitialisez votre mot de passe Voxera',
    resetTitle: 'Demande de réinitialisation',
    resetHello: (name) => `Bonjour ${name},`,
    resetBody: 'Nous avons reçu une demande de réinitialisation du mot de passe de votre compte Voxera.',
    resetAction: 'Réinitialiser le mot de passe',
    resetFoot: 'Ce lien est à usage unique et expire dans 1 heure.',
    inviteSubject: (org) => `Vous êtes invité à rejoindre ${org} sur Voxera`,
    inviteTitle: (org) => `Rejoindre ${org} sur Voxera`,
    inviteBody: (inviter, org, role) => `${inviter} vous invite à collaborer dans ${org} en tant que ${role}.`,
    inviteAction: 'Accepter l’invitation',
    inviteFoot: 'Cette invitation expire dans 7 jours.',
  },
  ta: {
    ...en,
    verifySubject: 'உங்கள் Voxera கணக்கை உறுதிசெய்யுங்கள்',
    verifyTitle: (name) => `Voxera-க்கு வரவேற்கிறோம், ${name}`,
    verifyBody: 'கணக்கை இயக்கவும் சமூக சேனல்களை நிர்வகிக்கவும் உங்கள் மின்னஞ்சலை உறுதிசெய்யுங்கள்.',
    verifyAction: 'மின்னஞ்சலை உறுதிசெய்',
    verifyFoot: 'இந்த இணைப்பு 24 மணி நேரத்தில் காலாவதியாகும்.',
    resetSubject: 'Voxera கடவுச்சொல்லை மீட்டமைக்கவும்',
    resetTitle: 'கடவுச்சொல் மீட்டமைப்பு கோரிக்கை',
    resetHello: (name) => `வணக்கம் ${name},`,
    resetBody: 'உங்கள் Voxera கடவுச்சொல்லை மீட்டமைக்க கோரிக்கை வந்தது.',
    resetAction: 'கடவுச்சொல்லை மீட்டமை',
    resetFoot: 'இந்த இணைப்பு ஒரு முறை மட்டும், 1 மணி நேரத்தில் காலாவதியாகும்.',
    inviteSubject: (org) => `Voxera-வில் ${org}-க்கு அழைப்பு`,
    inviteTitle: (org) => `Voxera-வில் ${org}-ல் சேருங்கள்`,
    inviteBody: (inviter, org, role) => `${inviter} உங்களை ${org}-ல் ${role} ஆக இணைய அழைத்துள்ளார்.`,
    inviteAction: 'அழைப்பை ஏற்கவும்',
    inviteFoot: 'இந்த அழைப்பு 7 நாட்களில் காலாவதியாகும்.',
  },
  te: {
    ...en,
    verifySubject: 'మీ Voxera ఖాతాను ధృవీకరించండి',
    verifyTitle: (name) => `Voxeraకు స్వాగతం, ${name}`,
    verifyBody: 'ఖాతాను సక్రియం చేసి సోషల్ ఛానెళ్లను నిర్వహించడానికి ఇమెయిల్ ధృవీకరించండి.',
    verifyAction: 'ఇమెయిల్ ధృవీకరించండి',
    verifyFoot: 'ఈ లింక్ 24 గంటల్లో ముగుస్తుంది.',
    resetSubject: 'మీ Voxera పాస్‌వర్డ్‌ను రీసెట్ చేయండి',
    resetTitle: 'పాస్‌వర్డ్ రీసెట్ అభ్యర్థన',
    resetHello: (name) => `నమస్కారం ${name},`,
    resetBody: 'మీ Voxera పాస్‌వర్డ్‌ను రీసెట్ చేయాలనే అభ్యర్థన వచ్చింది.',
    resetAction: 'పాస్‌వర్డ్ రీసెట్',
    resetFoot: 'ఈ లింక్ ఒకసారి మాత్రమే, 1 గంటలో ముగుస్తుంది.',
    inviteSubject: (org) => `Voxeraలో ${org}కు ఆహ్వానం`,
    inviteTitle: (org) => `Voxeraలో ${org}లో చేరండి`,
    inviteBody: (inviter, org, role) => `${inviter} మిమ్మల్ని ${org}లో ${role}గా చేరమని ఆహ్వానించారు.`,
    inviteAction: 'ఆహ్వానం అంగీకరించండి',
    inviteFoot: 'ఈ ఆహ్వానం 7 రోజుల్లో ముగుస్తుంది.',
  },
  gu: {
    ...en,
    verifySubject: 'તમારું Voxera ખાતું ચકાસો',
    verifyTitle: (name) => `Voxeraમાં સ્વાગત છે, ${name}`,
    verifyBody: 'ખાતું સક્રિય કરવા અને સોશિયલ ચેનલો સંભાળવા ઇમેઇલ ચકાસો.',
    verifyAction: 'ઇમેઇલ ચકાસો',
    verifyFoot: 'આ લિંક 24 કલાકમાં સમાપ્ત થશે.',
    resetSubject: 'તમારો Voxera પાસવર્ડ રીસેટ કરો',
    resetTitle: 'પાસવર્ડ રીસેટ વિનંતી',
    resetHello: (name) => `નમસ્તે ${name},`,
    resetBody: 'તમારા Voxera પાસવર્ડને રીસેટ કરવાની વિનંતી મળી છે.',
    resetAction: 'પાસવર્ડ રીસેટ કરો',
    resetFoot: 'આ લિંક એક વારની છે અને 1 કલાકમાં સમાપ્ત થાય છે.',
    inviteSubject: (org) => `Voxera પર ${org}માં આમંત્રણ`,
    inviteTitle: (org) => `Voxera પર ${org}માં જોડાઓ`,
    inviteBody: (inviter, org, role) => `${inviter}એ તમને ${org}માં ${role} તરીકે જોડાવા આમંત્રણ આપ્યું છે.`,
    inviteAction: 'આમંત્રણ સ્વીકારો',
    inviteFoot: 'આ આમંત્રણ 7 દિવસમાં સમાપ્ત થશે.',
  },
  bn: {
    ...en,
    verifySubject: 'আপনার Voxera অ্যাকাউন্ট যাচাই করুন',
    verifyTitle: (name) => `Voxera-তে স্বাগতম, ${name}`,
    verifyBody: 'অ্যাকাউন্ট চালু করতে এবং সোশ্যাল চ্যানেল পরিচালনা করতে ইমেইল যাচাই করুন।',
    verifyAction: 'ইমেইল যাচাই করুন',
    verifyFoot: 'এই লিঙ্ক ২৪ ঘণ্টায় মেয়াদোত্তীর্ণ হবে।',
    resetSubject: 'আপনার Voxera পাসওয়ার্ড রিসেট করুন',
    resetTitle: 'পাসওয়ার্ড রিসেট অনুরোধ',
    resetHello: (name) => `হ্যালো ${name},`,
    resetBody: 'আপনার Voxera পাসওয়ার্ড রিসেটের অনুরোধ পেয়েছি।',
    resetAction: 'পাসওয়ার্ড রিসেট',
    resetFoot: 'এই লিঙ্ক একবার ব্যবহারযোগ্য এবং ১ ঘণ্টায় শেষ হবে।',
    inviteSubject: (org) => `Voxera-তে ${org}-এ আমন্ত্রণ`,
    inviteTitle: (org) => `Voxera-তে ${org}-এ যোগ দিন`,
    inviteBody: (inviter, org, role) => `${inviter} আপনাকে ${org}-এ ${role} হিসেবে যোগ দিতে আমন্ত্রণ জানিয়েছেন।`,
    inviteAction: 'আমন্ত্রণ গ্রহণ করুন',
    inviteFoot: 'এই আমন্ত্রণ ৭ দিনে শেষ হবে।',
  },
  ml: {
    ...en,
    verifySubject: 'നിങ്ങളുടെ Voxera അക്കൗണ്ട് സ്ഥിരീകരിക്കുക',
    verifyTitle: (name) => `Voxera-യിലേക്ക് സ്വാഗതം, ${name}`,
    verifyBody: 'അക്കൗണ്ട് സജീവമാക്കാനും സോഷ്യൽ ചാനലുകൾ കൈകാര്യം ചെയ്യാനും ഇമെയിൽ സ്ഥിരീകരിക്കുക.',
    verifyAction: 'ഇമെയിൽ സ്ഥിരീകരിക്കുക',
    verifyFoot: 'ഈ ലിങ്ക് 24 മണിക്കൂറിൽ കാലഹരണപ്പെടും.',
    resetSubject: 'Voxera പാസ്‌വേഡ് പുനഃസജ്ജമാക്കുക',
    resetTitle: 'പാസ്‌വേഡ് പുനഃസജ്ജീകരണ അഭ്യർത്ഥന',
    resetHello: (name) => `ഹലോ ${name},`,
    resetBody: 'നിങ്ങളുടെ Voxera പാസ്‌വേഡ് പുനഃസജ്ജമാക്കാനുള്ള അഭ്യർത്ഥന ലഭിച്ചു.',
    resetAction: 'പാസ്‌വേഡ് പുനഃസജ്ജമാക്കുക',
    resetFoot: 'ഈ ലിങ്ക് ഒരു തവണ മാത്രം, 1 മണിക്കൂറിൽ കാലഹരണപ്പെടും.',
    inviteSubject: (org) => `Voxera-യിൽ ${org}-ലേക്ക് ക്ഷണം`,
    inviteTitle: (org) => `Voxera-യിൽ ${org}-ൽ ചേരുക`,
    inviteBody: (inviter, org, role) => `${inviter} നിങ്ങളെ ${org}-ൽ ${role} ആയി ചേരാൻ ക്ഷണിച്ചു.`,
    inviteAction: 'ക്ഷണം സ്വീകരിക്കുക',
    inviteFoot: 'ഈ ക്ഷണം 7 ദിവസത്തിൽ കാലഹരണപ്പെടും.',
  },
  or: {
    ...en,
    verifySubject: 'ଆପଣଙ୍କ Voxera ଖାତା ଯାଞ୍ଚ କରନ୍ତୁ',
    verifyTitle: (name) => `Voxeraକୁ ସ୍ୱାଗତ, ${name}`,
    verifyBody: 'ଖାତା ସକ୍ରିୟ କରି ସୋସିଆଲ ଚ୍ୟାନେଲ ପରିଚାଳନା ପାଇଁ ଇମେଲ ଯାଞ୍ଚ କରନ୍ତୁ।',
    verifyAction: 'ଇମେଲ ଯାଞ୍ଚ କରନ୍ତୁ',
    verifyFoot: 'ଏହି ଲିଙ୍କ 24 ଘଣ୍ଟାରେ ସମାପ୍ତ ହେବ।',
    resetSubject: 'ଆପଣଙ୍କ Voxera ପାସୱାର୍ଡ ରିସେଟ କରନ୍ତୁ',
    resetTitle: 'ପାସୱାର୍ଡ ରିସେଟ ଅନୁରୋଧ',
    resetHello: (name) => `ନମସ୍କାର ${name},`,
    resetBody: 'ଆପଣଙ୍କ Voxera ପାସୱାର୍ଡ ରିସେଟ କରିବାକୁ ଅନୁରୋଧ ମିଳିଛି।',
    resetAction: 'ପାସୱାର୍ଡ ରିସେଟ',
    resetFoot: 'ଏହି ଲିଙ୍କ ଥରେ ବ୍ୟବହାର ହୁଏ ଏବଂ 1 ଘଣ୍ଟାରେ ସମାପ୍ତ ହୁଏ।',
    inviteSubject: (org) => `Voxeraରେ ${org}କୁ ଆମନ୍ତ୍ରଣ`,
    inviteTitle: (org) => `Voxeraରେ ${org}ରେ ଯୋଗ ଦିଅନ୍ତୁ`,
    inviteBody: (inviter, org, role) => `${inviter} ଆପଣଙ୍କୁ ${org}ରେ ${role} ଭାବେ ଯୋଗ ଦେବାକୁ ଆମନ୍ତ୍ରଣ କରିଛନ୍ତି।`,
    inviteAction: 'ଆମନ୍ତ୍ରଣ ଗ୍ରହଣ କରନ୍ତୁ',
    inviteFoot: 'ଏହି ଆମନ୍ତ୍ରଣ 7 ଦିନରେ ସମାପ୍ତ ହେବ।',
  },
  kn: {
    ...en,
    verifySubject: 'ನಿಮ್ಮ Voxera ಖಾತೆಯನ್ನು ಪರಿಶೀಲಿಸಿ',
    verifyTitle: (name) => `Voxeraಗೆ ಸ್ವಾಗತ, ${name}`,
    verifyBody: 'ಖಾತೆಯನ್ನು ಸಕ್ರಿಯಗೊಳಿಸಿ ಸಾಮಾಜಿಕ ಚಾನೆಲ್‌ಗಳನ್ನು ನಿರ್ವಹಿಸಲು ಇಮೇಲ್ ಪರಿಶೀಲಿಸಿ.',
    verifyAction: 'ಇಮೇಲ್ ಪರಿಶೀಲಿಸಿ',
    verifyFoot: 'ಈ ಲಿಂಕ್ 24 ಗಂಟೆಗಳಲ್ಲಿ ಅವಧಿ ಮುಗಿಯುತ್ತದೆ.',
    resetSubject: 'ನಿಮ್ಮ Voxera ಪಾಸ್‌ವರ್ಡ್ ಮರುಹೊಂದಿಸಿ',
    resetTitle: 'ಪಾಸ್‌ವರ್ಡ್ ಮರುಹೊಂದಿಕೆ ವಿನಂತಿ',
    resetHello: (name) => `ನಮಸ್ಕಾರ ${name},`,
    resetBody: 'ನಿಮ್ಮ Voxera ಪಾಸ್‌ವರ್ಡ್ ಮರುಹೊಂದಿಸಲು ವಿನಂತಿ ಬಂದಿದೆ.',
    resetAction: 'ಪಾಸ್‌ವರ್ಡ್ ಮರುಹೊಂದಿಸಿ',
    resetFoot: 'ಈ ಲಿಂಕ್ ಒಂದು ಬಾರಿ ಮಾತ್ರ, 1 ಗಂಟೆಯಲ್ಲಿ ಅವಧಿ ಮುಗಿಯುತ್ತದೆ.',
    inviteSubject: (org) => `Voxera ನಲ್ಲಿ ${org}ಗೆ ಆಹ್ವಾನ`,
    inviteTitle: (org) => `Voxera ನಲ್ಲಿ ${org}ಗೆ ಸೇರಿ`,
    inviteBody: (inviter, org, role) => `${inviter} ನಿಮ್ಮನ್ನು ${org} ನಲ್ಲಿ ${role} ಆಗಿ ಸೇರಲು ಆಹ್ವಾನಿಸಿದ್ದಾರೆ.`,
    inviteAction: 'ಆಹ್ವಾನ ಸ್ವೀಕರಿಸಿ',
    inviteFoot: 'ಈ ಆಹ್ವಾನ 7 ದಿನಗಳಲ್ಲಿ ಅವಧಿ ಮುಗಿಯುತ್ತದೆ.',
  },
};

export function emailCopy(locale?: string): EmailCopy {
  if (locale && locale in copies) return copies[locale as EmailLocale];
  const base = (locale || 'en').split('-')[0] as EmailLocale;
  return copies[base] || en;
}
