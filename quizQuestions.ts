import type { QuizQuestion } from '../types';

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  // INDIA & WORLD GK (12)
  {
    id: 'gk-1',
    category: 'gk',
    difficulty: 'easy',
    question: {
      en: 'Which river is known as the longest river flowing entirely within India?',
      hi: 'पूर्णतः भारत के भीतर बहने वाली सबसे लंबी नदी कौन सी है?',
    },
    options: {
      en: ['Godavari', 'Ganga', 'Yamuna', 'Narmada'],
      hi: ['गोदावरी', 'गंगा', 'यमुना', 'नर्मदा'],
    },
    correctIndex: 1,
    explanation: {
      en: 'The Ganga runs about 2,525 km from Gangotri through northern India before entering Bangladesh, with the longest course within India among major Indian rivers.',
      hi: 'गंगा गंगोत्री से निकलकर भारत में लगभग 2,525 किमी का सफर तय करती है और देश की प्रमुख नदियों में सबसे लंबा मार्ग भारत में ही बनाती है।',
    },
  },
  {
    id: 'gk-2',
    category: 'gk',
    difficulty: 'easy',
    question: {
      en: 'Which country is the largest producer of spices in the world?',
      hi: 'विश्व में मसालों का सबसे बड़ा उत्पादक देश कौन सा है?',
    },
    options: {
      en: ['Indonesia', 'India', 'Vietnam', 'Brazil'],
      hi: ['इंडोनेशिया', 'भारत', 'वियतनाम', 'ब्राज़ील'],
    },
    correctIndex: 1,
    explanation: {
      en: 'India produces over 70% of the world’s total spice output, led by turmeric, chili, cumin, and black pepper.',
      hi: 'भारत विश्व के कुल मसाला उत्पादन का 70% से अधिक हिस्सा पैदा करता है, जिसमें हल्दी, मिर्च, जीरा और काली मिर्च प्रमुख हैं।',
    },
  },
  {
    id: 'gk-3',
    category: 'gk',
    difficulty: 'medium',
    question: {
      en: 'Which city hosts the headquarters of the International Court of Justice?',
      hi: 'अंतर्राष्ट्रीय न्यायालय (ICJ) का मुख्यालय किस शहर में स्थित है?',
    },
    options: {
      en: ['Geneva', 'Vienna', 'The Hague', 'Brussels'],
      hi: ['जिनेवा', 'वियना', 'द हेग', 'ब्रुसेल्स'],
    },
    correctIndex: 2,
    explanation: {
      en: 'The Peace Palace in The Hague, Netherlands, serves as the seat of the International Court of Justice.',
      hi: 'नीदरलैंड्स के द हेग शहर में स्थित पीस पैलेस अंतर्राष्ट्रीय न्यायालय का मुख्यालय है।',
    },
  },
  {
    id: 'gk-4',
    category: 'gk',
    difficulty: 'medium',
    question: {
      en: 'Which Indian state has the longest coastline?',
      hi: 'भारत के किस राज्य की तटरेखा सबसे लंबी है?',
    },
    options: {
      en: ['Maharashtra', 'Tamil Nadu', 'Andhra Pradesh', 'Gujarat'],
      hi: ['महाराष्ट्र', 'तमिलनाडु', 'आंध्र प्रदेश', 'गुजरात'],
    },
    correctIndex: 3,
    explanation: {
      en: 'Gujarat has the longest mainland coastline in India at roughly 1,600 km along the Arabian Sea.',
      hi: 'गुजरात के पास अरब सागर के किनारे लगभग 1,600 किमी की भारत की सबसे लंबी मुख्य भूमि तटरेखा है।',
    },
  },
  {
    id: 'gk-5',
    category: 'gk',
    difficulty: 'easy',
    question: {
      en: 'What is the currency of Japan?',
      hi: 'जापान की आधिकारिक मुद्रा क्या है?',
    },
    options: {
      en: ['Won', 'Yuan', 'Yen', 'Baht'],
      hi: ['वॉन', 'युआन', 'येन', 'बात'],
    },
    correctIndex: 2,
    explanation: {
      en: 'The Japanese Yen (JPY, ¥) has been Japan’s official currency since 1871.',
      hi: 'जापानी येन (JPY, ¥) वर्ष 1871 से जापान की आधिकारिक मुद्रा है।',
    },
  },
  {
    id: 'gk-6',
    category: 'gk',
    difficulty: 'medium',
    question: {
      en: 'Which strait separates India from Sri Lanka?',
      hi: 'कौन सी जलसंधि भारत को श्रीलंका से अलग करती है?',
    },
    options: {
      en: ['Malacca Strait', 'Palk Strait', 'Hormuz Strait', 'Bering Strait'],
      hi: ['मलक्का जलसंधि', 'पाक जलसंधि', 'होर्मुज जलसंधि', 'बेरिंग जलसंधि'],
    },
    correctIndex: 1,
    explanation: {
      en: 'The Palk Strait connects the Bay of Bengal in the northeast with Palk Bay and the Gulf of Mannar between Tamil Nadu and Sri Lanka.',
      hi: 'पाक जलसंधि तमिलनाडु और उत्तरी श्रीलंका के बीच स्थित है और बंगाल की खाड़ी को मन्नार की खाड़ी से जोड़ती है।',
    },
  },
  {
    id: 'gk-7',
    category: 'gk',
    difficulty: 'hard',
    question: {
      en: 'Which mountain pass connects Leh in Ladakh to the Nubra Valley?',
      hi: 'लद्दाख में लेह को नुब्रा घाटी से कौन सा दर्रा जोड़ता है?',
    },
    options: {
      en: ['Nathu La', 'Khardung La', 'Rohtang Pass', 'Zoji La'],
      hi: ['नाथू ला', 'खारदुंग ला', 'रोहतांग दर्रा', 'ज़ोजिला'],
    },
    correctIndex: 1,
    explanation: {
      en: 'Khardung La, standing at over 5,350 meters in the Ladakh range, is the historic gateway from Leh to the Nubra and Shyok valleys.',
      hi: 'खारदुंग ला लद्दाख श्रेणी में 5,350 मीटर से अधिक ऊँचाई पर स्थित है और लेह को नुब्रा घाटी से जोड़ता है।',
    },
  },
  {
    id: 'gk-8',
    category: 'gk',
    difficulty: 'easy',
    question: {
      en: 'Which continent contains the Sahara Desert?',
      hi: 'सहारा मरुस्थल किस महाद्वीप में स्थित है?',
    },
    options: {
      en: ['Asia', 'South America', 'Africa', 'Australia'],
      hi: ['एशिया', 'दक्षिण अमेरिका', 'अफ्रीका', 'ऑस्ट्रेलिया'],
    },
    correctIndex: 2,
    explanation: {
      en: 'The Sahara spans roughly 9.2 million sq km across North Africa, making it the largest hot desert on Earth.',
      hi: 'सहारा उत्तरी अफ्रीका में लगभग 92 लाख वर्ग किमी में फैला पृथ्वी का सबसे बड़ा गर्म मरुस्थल है।',
    },
  },
  {
    id: 'gk-9',
    category: 'gk',
    difficulty: 'medium',
    question: {
      en: 'In which Indian city is the National Institute of Oceanography headquartered?',
      hi: 'राष्ट्रीय समुद्र विज्ञान संस्थान (NIO) का मुख्यालय किस भारतीय शहर में है?',
    },
    options: {
      en: ['Kochi', 'Dona Paula (Goa)', 'Visakhapatnam', 'Chennai'],
      hi: ['कोच्चि', 'डोना पाउला (गोवा)', 'विशाखापत्तनम', 'चेन्नई'],
    },
    correctIndex: 1,
    explanation: {
      en: 'CSIR–National Institute of Oceanography is headquartered at Dona Paula in Goa.',
      hi: 'सीएसआईआर–राष्ट्रीय समुद्र विज्ञान संस्थान का मुख्यालय गोवा के डोना पाउला में स्थित है।',
    },
  },
  {
    id: 'gk-10',
    category: 'gk',
    difficulty: 'medium',
    question: {
      en: 'Which planet has the shortest day (fastest rotation) in our Solar System?',
      hi: 'हमारे सौर मंडल में किस ग्रह का दिन सबसे छोटा (सबसे तेज़ घूर्णन) होता है?',
    },
    options: {
      en: ['Mercury', 'Mars', 'Jupiter', 'Neptune'],
      hi: ['बुध', 'मंगल', 'बृहस्पति', 'वरुण'],
    },
    correctIndex: 2,
    explanation: {
      en: 'Jupiter completes one full rotation in just under 10 hours, faster than any other planet in the Solar System.',
      hi: 'बृहस्पति केवल लगभग 10 घंटे में एक पूरा चक्कर लगा लेता है, जो सौर मंडल में सबसे तेज़ है।',
    },
  },
  {
    id: 'gk-11',
    category: 'gk',
    difficulty: 'hard',
    question: {
      en: 'Which lake in India is the world’s only floating national park home to Keibul Lamjao?',
      hi: 'भारत की कौन सी झील दुनिया के एकमात्र तैरते हुए राष्ट्रीय उद्यान (केइबुल लामजाओ) का घर है?',
    },
    options: {
      en: ['Chilika Lake', 'Loktak Lake', 'Wular Lake', 'Pulicat Lake'],
      hi: ['चिल्का झील', 'लोकटक झील', 'वुलर झील', 'पुलिकट झील'],
    },
    correctIndex: 1,
    explanation: {
      en: 'Loktak Lake in Manipur features floating phumdis (biomass mats) that form the Keibul Lamjao National Park.',
      hi: 'मणिपुर की लोकटक झील में तैरते हुए फुमदी द्वीप केइबुल लामजाओ राष्ट्रीय उद्यान का निर्माण करते हैं।',
    },
  },
  {
    id: 'gk-12',
    category: 'gk',
    difficulty: 'easy',
    question: {
      en: 'How many time zones does India officially follow across the country?',
      hi: 'भारत आधिकारिक तौर पर पूरे देश में कितने समय क्षेत्र (Time Zone) का पालन करता है?',
    },
    options: {
      en: ['One (UTC+5:30)', 'Two', 'Three', 'Four'],
      hi: ['एक (UTC+5:30)', 'दो', 'तीन', 'चार'],
    },
    correctIndex: 0,
    explanation: {
      en: 'India follows a single standard time zone: Indian Standard Time (IST), which is UTC+05:30.',
      hi: 'भारत एक ही मानक समय क्षेत्र भारतीय मानक समय (IST, UTC+05:30) का पालन करता है।',
    },
  },

  // SCIENCE & TECH (12)
  {
    id: 'sci-1',
    category: 'science',
    difficulty: 'easy',
    question: {
      en: 'Which gas makes up approximately 78% of Earth’s atmosphere?',
      hi: 'पृथ्वी के वायुमंडल का लगभग 78% हिस्सा किस गैस से बना है?',
    },
    options: {
      en: ['Oxygen', 'Carbon Dioxide', 'Nitrogen', 'Argon'],
      hi: ['ऑक्सीजन', 'कार्बन डाइऑक्साइड', 'नाइट्रोजन', 'आर्गन'],
    },
    correctIndex: 2,
    explanation: {
      en: 'Dry air consists of about 78% nitrogen, 21% oxygen, and 1% argon and trace gases.',
      hi: 'शुष्क वायु में लगभग 78% नाइट्रोजन, 21% ऑक्सीजन और 1% आर्गन व अन्य गैसें होती हैं।',
    },
  },
  {
    id: 'sci-2',
    category: 'science',
    difficulty: 'easy',
    question: {
      en: 'What was the name of ISRO’s 2023 lunar mission that successfully landed near the Moon’s south pole?',
      hi: '2023 में चंद्रमा के दक्षिणी ध्रुव के पास सफलतापूर्वक उतरने वाले इसरो (ISRO) के मिशन का नाम क्या था?',
    },
    options: {
      en: ['Mangalyaan', 'Chandrayaan-3', 'Aditya-L1', 'Gaganyaan'],
      hi: ['मंगलयान', 'चंद्रयान-3', 'आदित्य-एल1', 'गगनयान'],
    },
    correctIndex: 1,
    explanation: {
      en: 'Chandrayaan-3’s Vikram lander touched down safely near the lunar south pole on 23 August 2023.',
      hi: 'चंद्रयान-3 के विक्रम लैंडर ने 23 अगस्त 2023 को चंद्रमा के दक्षिणी ध्रुव के पास सफल सॉफ्ट लैंडिंग की थी।',
    },
  },
  {
    id: 'sci-3',
    category: 'science',
    difficulty: 'medium',
    question: {
      en: 'Which organelle is known as the powerhouse of a eukaryotic cell?',
      hi: 'यूकैरियोटिक कोशिका का "पावरहाउस" किस कोशिकांग को कहा जाता है?',
    },
    options: {
      en: ['Ribosome', 'Golgi Apparatus', 'Mitochondrion', 'Lysosome'],
      hi: ['राइबोसोम', 'गॉल्जी काय', 'माइटोकॉन्ड्रिया', 'लाइसोसोम'],
    },
    correctIndex: 2,
    explanation: {
      en: 'Mitochondria generate most of the cell’s supply of ATP (adenosine triphosphate), used as chemical energy.',
      hi: 'माइटोकॉन्ड्रिया कोशिका की अधिकांश रासायनिक ऊर्जा (ATP) का निर्माण करते हैं।',
    },
  },
  {
    id: 'sci-4',
    category: 'science',
    difficulty: 'medium',
    question: {
      en: 'What does HTTP stand for on the World Wide Web?',
      hi: 'वर्ल्ड वाइड वेब पर HTTP का पूरा नाम क्या है?',
    },
    options: {
      en: [
        'HyperText Transfer Protocol',
        'High Transmission Text Process',
        'Hyperlink Tracking Terminal Port',
        'Host Transfer Transport Protocol',
      ],
      hi: [
        'हाइपरटेक्स्ट ट्रांसफर प्रोटोकॉल',
        'हाई ट्रांसमिशन टेक्स्ट प्रोसेस',
        'हाइपरलिंक ट्रैकिंग टर्मिनल पोर्ट',
        'होस्ट ट्रांसफर ट्रांसपोर्ट प्रोटोकॉल',
      ],
    },
    correctIndex: 0,
    explanation: {
      en: 'HyperText Transfer Protocol (HTTP) is the foundational application protocol for transmitting web pages and APIs.',
      hi: 'हाइपरटेक्स्ट ट्रांसफर प्रोटोकॉल (HTTP) वेब पेज और डेटा के आदान-प्रदान का आधारभूत प्रोटोकॉल है।',
    },
  },
  {
    id: 'sci-5',
    category: 'science',
    difficulty: 'easy',
    question: {
      en: 'Which vitamin is primarily produced when human skin is exposed to sunlight?',
      hi: 'सूर्य की रोशनी के संपर्क में आने पर मानव त्वचा मुख्य रूप से कौन सा विटामिन बनाती है?',
    },
    options: {
      en: ['Vitamin A', 'Vitamin C', 'Vitamin D', 'Vitamin K'],
      hi: ['विटामिन A', 'विटामिन C', 'विटामिन D', 'विटामिन K'],
    },
    correctIndex: 2,
    explanation: {
      en: 'UVB rays trigger Vitamin D synthesis in skin cells, supporting calcium absorption and bone health.',
      hi: 'सूर्य की UVB किरणें त्वचा में विटामिन D के निर्माण को सक्रिय करती हैं, जो हड्डियों के लिए आवश्यक है।',
    },
  },
  {
    id: 'sci-6',
    category: 'science',
    difficulty: 'medium',
    question: {
      en: 'What is the SI unit of electrical resistance?',
      hi: 'विद्युत प्रतिरोध (Electrical Resistance) की SI इकाई क्या है?',
    },
    options: {
      en: ['Volt', 'Ampere', 'Ohm', 'Watt'],
      hi: ['वोल्ट', 'एम्पियर', 'ओम (Ohm)', 'वाट'],
    },
    correctIndex: 2,
    explanation: {
      en: 'Electrical resistance is measured in Ohms (Ω), named after German physicist Georg Simon Ohm.',
      hi: 'विद्युत प्रतिरोध को ओम (Ω) में मापा जाता है, जिसका नाम भौतिक विज्ञानी जॉर्ज साइमन ओम के नाम पर रखा गया।',
    },
  },
  {
    id: 'sci-7',
    category: 'science',
    difficulty: 'hard',
    question: {
      en: 'Which Indian physicist won the 1930 Nobel Prize for discovering how light scatters in transparent media?',
      hi: 'पारदर्शी माध्यम में प्रकाश के प्रकीर्णन की खोज के लिए 1930 में नोबेल पुरस्कार किस भारतीय वैज्ञानिक ने जीता?',
    },
    options: {
      en: ['Satyendra Nath Bose', 'C. V. Raman', 'Homi J. Bhabha', 'Meghnad Saha'],
      hi: ['सत्येंद्र नाथ बोस', 'सी. वी. रमन', 'होमी जे. भाभा', 'मेघनाद साहा'],
    },
    correctIndex: 1,
    explanation: {
      en: 'Sir Chandrasekhara Venkata Raman discovered the Raman Effect in 1928 and received the Nobel Prize in Physics in 1930.',
      hi: 'सर सी. वी. रमन ने 1928 में "रमन प्रभाव" की खोज की, जिसके लिए उन्हें 1930 में भौतिकी का नोबेल पुरस्कार मिला।',
    },
  },
  {
    id: 'sci-8',
    category: 'science',
    difficulty: 'medium',
    question: {
      en: 'In computing, how many bits make up one byte?',
      hi: 'कंप्यूटिंग में एक बाइट (Byte) में कितने बिट्स होते हैं?',
    },
    options: {
      en: ['4 bits', '8 bits', '16 bits', '32 bits'],
      hi: ['4 बिट्स', '8 बिट्स', '16 बिट्स', '32 बिट्स'],
    },
    correctIndex: 1,
    explanation: {
      en: 'A standard byte consists of 8 bits, capable of representing 256 distinct values (0 to 255).',
      hi: 'एक मानक बाइट में 8 बिट्स होते हैं, जो 256 अलग-अलग मान (0 से 255) दर्शा सकते हैं।',
    },
  },
  {
    id: 'sci-9',
    category: 'science',
    difficulty: 'easy',
    question: {
      en: 'Which metal is liquid at standard room temperature (around 25°C)?',
      hi: 'कौन सी धातु सामान्य कमरे के तापमान (लगभग 25°C) पर तरल अवस्था में होती है?',
    },
    options: {
      en: ['Aluminum', 'Mercury', 'Zinc', 'Lead'],
      hi: ['एल्युमिनियम', 'पारा (Mercury)', 'जस्ता', 'सीसा'],
    },
    correctIndex: 1,
    explanation: {
      en: 'Mercury (Hg) melts at -38.8°C, making it the only metallic element that is liquid at standard room temperature.',
      hi: 'पारा (-38.8°C पर पिघलता है) एकमात्र ऐसी धातु है जो सामान्य कमरे के तापमान पर तरल रहती है।',
    },
  },
  {
    id: 'sci-10',
    category: 'science',
    difficulty: 'hard',
    question: {
      en: 'Which phenomenon bends light waves as they pass from air into water?',
      hi: 'हवा से पानी में प्रवेश करने पर प्रकाश की किरणों के मुड़ने की घटना को क्या कहते हैं?',
    },
    options: {
      en: ['Diffraction', 'Refraction', 'Polarization', 'Interference'],
      hi: ['विवर्तन', 'अपवर्तन (Refraction)', 'ध्रुवण', 'व्यतिकरण'],
    },
    correctIndex: 1,
    explanation: {
      en: 'Refraction occurs because light changes speed when moving between media of different optical densities.',
      hi: 'विभिन्न घनत्व वाले माध्यमों में प्रकाश की गति बदलने के कारण अपवर्तन (Refraction) होता है।',
    },
  },
  {
    id: 'sci-11',
    category: 'science',
    difficulty: 'medium',
    question: {
      en: 'Which blood cells are primarily responsible for carrying oxygen from the lungs to tissues?',
      hi: 'फेफड़ों से शरीर के ऊतकों तक ऑक्सीजन पहुँचाने का मुख्य कार्य कौन सी रक्त कोशिकाएं करती हैं?',
    },
    options: {
      en: ['White blood cells', 'Platelets', 'Red blood cells', 'Plasma cells'],
      hi: ['श्वेत रक्त कोशिकाएं', 'प्लेटलेट्स', 'लाल रक्त कोशिकाएं', 'प्लाज्मा कोशिकाएं'],
    },
    correctIndex: 2,
    explanation: {
      en: 'Red blood cells contain hemoglobin, an iron-rich protein that binds oxygen for delivery across the body.',
      hi: 'लाल रक्त कोशिकाओं में हीमोग्लोबिन होता है, जो ऑक्सीजन को पूरे शरीर में पहुँचाता है।',
    },
  },
  {
    id: 'sci-12',
    category: 'science',
    difficulty: 'easy',
    question: {
      en: 'What is the approximate speed of light in a vacuum?',
      hi: 'निर्वात (Vacuum) में प्रकाश की लगभग गति क्या होती है?',
    },
    options: {
      en: ['30,000 km/s', '300,000 km/s', '3,000 km/s', '3,000,000 km/s'],
      hi: ['30,000 किमी/सेकंड', '300,000 किमी/सेकंड', '3,000 किमी/सेकंड', '30,00,000 किमी/सेकंड'],
    },
    correctIndex: 1,
    explanation: {
      en: 'Light travels through a vacuum at 299,792,458 meters per second—approximately 300,000 km/s.',
      hi: 'निर्वात में प्रकाश की गति लगभग 3,00,000 किलोमीटर प्रति सेकंड (299,792,458 मी/से) होती है।',
    },
  },

  // HISTORY & CULTURE (12)
  {
    id: 'his-1',
    category: 'history',
    difficulty: 'easy',
    question: {
      en: 'In which year did India adopt its Constitution and become a Republic?',
      hi: 'भारत ने अपना संविधान किस वर्ष लागू किया और गणतंत्र बना?',
    },
    options: {
      en: ['1947', '1948', '1950', '1952'],
      hi: ['1947', '1948', '1950', '1952'],
    },
    correctIndex: 2,
    explanation: {
      en: 'The Constitution of India came into effect on 26 January 1950, celebrated annually as Republic Day.',
      hi: 'भारत का संविधान 26 जनवरी 1950 को लागू हुआ था, जिसे हर वर्ष गणतंत्र दिवस के रूप में मनाया जाता है।',
    },
  },
  {
    id: 'his-2',
    category: 'history',
    difficulty: 'medium',
    question: {
      en: 'Which ancient university in Bihar was a major global center of learning from the 5th to 12th century CE?',
      hi: 'बिहार में कौन सा प्राचीन विश्वविद्यालय 5वीं से 12वीं शताब्दी तक शिक्षा का प्रमुख वैश्विक केंद्र था?',
    },
    options: {
      en: ['Taxila', 'Nalanda', 'Vallabhi', 'Pushpagiri'],
      hi: ['तक्षशिला', 'नालंदा', 'वल्लभी', 'पुष्पगिरि'],
    },
    correctIndex: 1,
    explanation: {
      en: 'Nalanda Mahavihara attracted scholars from China, Korea, Tibet, and Central Asia for centuries.',
      hi: 'नालंदा महाविहार सदियों तक चीन, कोरिया, तिब्बत और मध्य एशिया के विद्वानों को आकर्षित करता रहा।',
    },
  },
  {
    id: 'his-3',
    category: 'history',
    difficulty: 'easy',
    question: {
      en: 'Who composed India’s national anthem, "Jana Gana Mana"?',
      hi: 'भारत के राष्ट्रगान "जन गण मन" की रचना किसने की थी?',
    },
    options: {
      en: ['Bankim Chandra Chatterjee', 'Rabindranath Tagore', 'Sarojini Naidu', 'Subramania Bharati'],
      hi: ['बंकिम चंद्र चटर्जी', 'रबींद्रनाथ टैगोर', 'सरोजिनी नायडू', 'सुब्रह्मण्य भारती'],
    },
    correctIndex: 1,
    explanation: {
      en: 'Nobel laureate Rabindranath Tagore originally composed the song in Bengali ("Bharoto Bhagyo Bidhata") in 1911.',
      hi: 'नोबेल पुरस्कार विजेता रबींद्रनाथ टैगोर ने 1911 में इसकी रचना की थी, जिसे 1950 में राष्ट्रगान के रूप में अपनाया गया।',
    },
  },
  {
    id: 'his-4',
    category: 'history',
    difficulty: 'medium',
    question: {
      en: 'Which Indus Valley Civilization site is famous for its ancient dockyard?',
      hi: 'सिंधु घाटी सभ्यता का कौन सा स्थल अपने प्राचीन गोदीवाड़ा (Dockyard) के लिए प्रसिद्ध है?',
    },
    options: {
      en: ['Kalibangan', 'Lothal', 'Rakhigarhi', 'Banawali'],
      hi: ['कालीबंगन', 'लोथल', 'राखीगढ़ी', 'बनावली'],
    },
    correctIndex: 1,
    explanation: {
      en: 'Lothal in Gujarat featured one of the world’s earliest known brick-built dockyards for maritime trade.',
      hi: 'गुजरात में स्थित लोथल समुद्री व्यापार के लिए बने विश्व के सबसे प्राचीन गोदीवाड़ों में से एक के लिए जाना जाता है।',
    },
  },
  {
    id: 'his-5',
    category: 'history',
    difficulty: 'medium',
    question: {
      en: 'Which classical dance form originated in the temples of Odisha?',
      hi: 'ओडिशा के मंदिरों से किस शास्त्रीय नृत्य शैली की उत्पत्ति हुई?',
    },
    options: {
      en: ['Kathak', 'Kuchipudi', 'Odissi', 'Manipuri'],
      hi: ['कथक', 'कुचिपुड़ी', 'ओडिसी', 'मणिपुरी'],
    },
    correctIndex: 2,
    explanation: {
      en: 'Odissi is one of India’s oldest surviving classical dance forms, deeply rooted in Odisha’s temple sculptures and music.',
      hi: 'ओडिसी भारत की सबसे प्राचीन शास्त्रीय नृत्य शैलियों में से एक है, जो ओडिशा की मंदिर परंपरा से जुड़ी है।',
    },
  },
  {
    id: 'his-6',
    category: 'history',
    difficulty: 'hard',
    question: {
      en: 'In which year was the printing press with movable metal type introduced in Europe by Johannes Gutenberg?',
      hi: 'योहानेस गुटेनबर्ग ने यूरोप में चल धातु टाइप (Movable Type) वाला प्रिंटिंग प्रेस किस शताब्दी के मध्य में बनाया?',
    },
    options: {
      en: ['Around 1340', 'Around 1440', 'Around 1540', 'Around 1640'],
      hi: ['लगभग 1340', 'लगभग 1440', 'लगभग 1540', 'लगभग 1640'],
    },
    correctIndex: 1,
    explanation: {
      en: 'Gutenberg developed his mechanical movable-type printing press around 1440 in Mainz, transforming global literacy.',
      hi: 'गुटेनबर्ग ने लगभग 1440 ईस्वी में मेंज़ (जर्मनी) में प्रिंटिंग प्रेस विकसित किया, जिसने ज्ञान के प्रसार में क्रांति ला दी।',
    },
  },
  {
    id: 'his-7',
    category: 'history',
    difficulty: 'easy',
    question: {
      en: 'Which monument in Agra was commissioned by Mughal Emperor Shah Jahan in 1632?',
      hi: 'आगरा में किस स्मारक का निर्माण मुगल सम्राट शाहजहाँ ने 1632 में शुरू करवाया था?',
    },
    options: {
      en: ['Fatehpur Sikri', 'Taj Mahal', 'Humayun’s Tomb', 'Qutub Minar'],
      hi: ['फतेहपुर सीकरी', 'ताजमहल', 'हुमायूँ का मकबरा', 'कुतुब मीनार'],
    },
    correctIndex: 1,
    explanation: {
      en: 'The Taj Mahal on the banks of the Yamuna River is a UNESCO World Heritage Site completed in the 1640s.',
      hi: 'यमुना नदी के किनारे स्थित ताजमहल एक यूनेस्को विश्व धरोहर स्थल है।',
    },
  },
  {
    id: 'his-8',
    category: 'history',
    difficulty: 'medium',
    question: {
      en: 'Who was the Chairman of the Drafting Committee of the Indian Constitution?',
      hi: 'भारतीय संविधान की प्रारूप समिति (Drafting Committee) के अध्यक्ष कौन थे?',
    },
    options: {
      en: ['Dr. Rajendra Prasad', 'Dr. B. R. Ambedkar', 'Sardar Vallabhbhai Patel', 'Jawaharlal Nehru'],
      hi: ['डॉ. राजेंद्र प्रसाद', 'डॉ. बी. आर. अंबेडकर', 'सरदार वल्लभभाई पटेल', 'जवाहरलाल नेहरू'],
    },
    correctIndex: 1,
    explanation: {
      en: 'Dr. Bhimrao Ramji Ambedkar chaired the seven-member Drafting Committee appointed on 29 August 1947.',
      hi: 'डॉ. भीमराव रामजी अंबेडकर 29 अगस्त 1947 को गठित सात सदस्यीय प्रारूप समिति के अध्यक्ष थे।',
    },
  },
  {
    id: 'his-9',
    category: 'history',
    difficulty: 'medium',
    question: {
      en: 'Which festival is celebrated in Kerala to welcome King Mahabali and mark the harvest season?',
      hi: 'केरल में राजा महाबली के स्वागत और फसल कटाई के उत्सव के रूप में कौन सा पर्व मनाया जाता है?',
    },
    options: {
      en: ['Pongal', 'Onam', 'Bihu', 'Baisakhi'],
      hi: ['पोंगल', 'ओणम', 'बिहू', 'बैसाखी'],
    },
    correctIndex: 1,
    explanation: {
      en: 'Onam is Kerala’s major ten-day harvest festival featuring Pookalam flower carpets and Vallam Kali boat races.',
      hi: 'ओणम केरल का प्रमुख दस दिवसीय फसल पर्व है, जिसमें फूलों की रंगोली (पूक्कलम) और नौका दौड़ होती है।',
    },
  },
  {
    id: 'his-10',
    category: 'history',
    difficulty: 'hard',
    question: {
      en: 'Which Mauryan emperor’s rock edicts were deciphered in 1837 by James Prinsep?',
      hi: '1837 में जेम्स प्रिंसेप ने किस मौर्य सम्राट के शिलालेखों की लिपि को पहली बार पढ़ा था?',
    },
    options: {
      en: ['Chandragupta Maurya', 'Bindusara', 'Ashoka', 'Brihadratha'],
      hi: ['चंद्रगुप्त मौर्य', 'बिंदुसार', 'अशोक', 'बृहद्रथ'],
    },
    correctIndex: 2,
    explanation: {
      en: 'James Prinsep deciphered the Brahmi script on Emperor Ashoka’s edicts, unlocking major chapters of ancient Indian history.',
      hi: 'जेम्स प्रिंसेप ने सम्राट अशोक के अभिलेखों की ब्राह्मी लिपि को पढ़कर प्राचीन भारतीय इतिहास के कई अध्याय उजागर किए।',
    },
  },
  {
    id: 'his-11',
    category: 'history',
    difficulty: 'easy',
    question: {
      en: 'Where did the 1930 Salt March (Dandi March) led by Mahatma Gandhi conclude?',
      hi: '1930 में महात्मा गांधी के नेतृत्व में हुआ नमक सत्याग्रह (दांडी मार्च) कहाँ समाप्त हुआ था?',
    },
    options: {
      en: ['Sabarmati', 'Dandi', 'Champaran', 'Wardha'],
      hi: ['साबरमती', 'दांडी', 'चंपारण', 'वर्धा'],
    },
    correctIndex: 1,
    explanation: {
      en: 'Gandhi walked roughly 385 km from Sabarmati Ashram to the coastal village of Dandi in Gujarat.',
      hi: 'गांधीजी ने साबरमती आश्रम से गुजरात के तटीय गांव दांडी तक लगभग 385 किमी की पैदल यात्रा की थी।',
    },
  },
  {
    id: 'his-12',
    category: 'history',
    difficulty: 'medium',
    question: {
      en: 'Which ancient civilization built the stone city of Machu Picchu high in the Andes Mountains?',
      hi: 'एंडीज़ पर्वत की ऊँचाइयों पर स्थित माचू पिचू शहर का निर्माण किस प्राचीन सभ्यता ने किया था?',
    },
    options: {
      en: ['Maya', 'Aztec', 'Inca', 'Olmec'],
      hi: ['माया', 'एज़्टेक', 'इंका', 'ओल्मेक'],
    },
    correctIndex: 2,
    explanation: {
      en: 'Built in the 15th century in Peru, Machu Picchu is the most iconic surviving citadel of the Inca Empire.',
      hi: 'पेरू में 15वीं शताब्दी में निर्मित माचू पिचू इंका साम्राज्य की सबसे प्रसिद्ध धरोहर है।',
    },
  },

  // LOGIC & MATH (12)
  {
    id: 'log-1',
    category: 'logic',
    difficulty: 'easy',
    question: {
      en: 'What is the next number in the sequence: 2, 6, 12, 20, 30, ...?',
      hi: 'इस श्रृंखला में अगली संख्या क्या होगी: 2, 6, 12, 20, 30, ...?',
    },
    options: {
      en: ['38', '40', '42', '44'],
      hi: ['38', '40', '42', '44'],
    },
    correctIndex: 2,
    explanation: {
      en: 'Differences increase by 2 each step (+4, +6, +8, +10, +12). So 30 + 12 = 42.',
      hi: 'अंतर हर कदम पर 2 बढ़ रहा है (+4, +6, +8, +10, +12)। इसलिए 30 + 12 = 42।',
    },
  },
  {
    id: 'log-2',
    category: 'logic',
    difficulty: 'easy',
    question: {
      en: 'If a train travels at a constant speed of 72 km/h, how far does it travel in 25 minutes?',
      hi: 'यदि एक ट्रेन 72 किमी/घंटा की स्थिर गति से चलती है, तो वह 25 मिनट में कितनी दूरी तय करेगी?',
    },
    options: {
      en: ['24 km', '30 km', '32 km', '36 km'],
      hi: ['24 किमी', '30 किमी', '32 किमी', '36 किमी'],
    },
    correctIndex: 1,
    explanation: {
      en: '72 km/h = 1.2 km/minute. In 25 minutes: 1.2 × 25 = 30 km.',
      hi: '72 किमी/घंटा = 1.2 किमी/मिनट। 25 मिनट में: 1.2 × 25 = 30 किमी।',
    },
  },
  {
    id: 'log-3',
    category: 'logic',
    difficulty: 'medium',
    question: {
      en: 'Which number is the only even prime number?',
      hi: 'एकमात्र सम अभाज्य संख्या (Even Prime Number) कौन सी है?',
    },
    options: {
      en: ['0', '2', '4', '6'],
      hi: ['0', '2', '4', '6'],
    },
    correctIndex: 1,
    explanation: {
      en: '2 is divisible only by 1 and itself; every other even integer is divisible by 2.',
      hi: '2 केवल 1 और स्वयं से विभाज्य है; बाकी सभी सम संख्याएँ 2 से विभाज्य होती हैं।',
    },
  },
  {
    id: 'log-4',
    category: 'logic',
    difficulty: 'medium',
    question: {
      en: 'An item costs ₹1,000. Its price increases by 20% and then decreases by 20%. What is the final price?',
      hi: 'एक वस्तु की कीमत ₹1,000 है। पहले कीमत 20% बढ़ती है और फिर 20% घटती है। अंतिम कीमत क्या होगी?',
    },
    options: {
      en: ['₹1,000', '₹960', '₹980', '₹1,040'],
      hi: ['₹1,000', '₹960', '₹980', '₹1,040'],
    },
    correctIndex: 1,
    explanation: {
      en: 'After +20%: ₹1,200. After -20% of ₹1,200 (₹240): ₹1,200 - ₹240 = ₹960.',
      hi: '20% बढ़ने पर: ₹1,200। फिर 1,200 का 20% (₹240) घटने पर: ₹1,200 - ₹240 = ₹960।',
    },
  },
  {
    id: 'log-5',
    category: 'logic',
    difficulty: 'medium',
    question: {
      en: 'If ALL roses are flowers and SOME flowers fade quickly, which conclusion MUST be true?',
      hi: 'यदि "सभी गुलाब फूल हैं" और "कुछ फूल जल्दी मुरझाते हैं", तो कौन सा निष्कर्ष निश्चित रूप से सत्य है?',
    },
    options: {
      en: [
        'All roses fade quickly',
        'Some roses fade quickly',
        'No roses fade quickly',
        'None of the above necessarily follows',
      ],
      hi: [
        'सभी गुलाब जल्दी मुरझाते हैं',
        'कुछ गुलाब जल्दी मुरझाते हैं',
        'कोई गुलाब जल्दी नहीं मुरझाता',
        'इनमें से कोई भी निश्चित रूप से सिद्ध नहीं होता',
      ],
    },
    correctIndex: 3,
    explanation: {
      en: 'The flowers that fade quickly might belong entirely to non-rose flowers, so none of the first three claims is guaranteed.',
      hi: 'जल्दी मुरझाने वाले फूल पूरी तरह अन्य फूल भी हो सकते हैं, इसलिए पहले तीन में से कोई भी कथन निश्चित नहीं है।',
    },
  },
  {
    id: 'log-6',
    category: 'logic',
    difficulty: 'easy',
    question: {
      en: 'What is the sum of the interior angles of any triangle?',
      hi: 'किसी भी त्रिभुज के तीनों आंतरिक कोणों का योग कितना होता है?',
    },
    options: {
      en: ['90°', '180°', '270°', '360°'],
      hi: ['90°', '180°', '270°', '360°'],
    },
    correctIndex: 1,
    explanation: {
      en: 'In Euclidean geometry, the three interior angles of every triangle always add up to 180°.',
      hi: 'सामान्य ज्यामिति में किसी भी त्रिभुज के तीनों कोणों का योग हमेशा 180° होता है।',
    },
  },
  {
    id: 'log-7',
    category: 'logic',
    difficulty: 'hard',
    question: {
      en: 'A clock shows 3:15. What is the acute angle between the hour hand and the minute hand?',
      hi: 'एक घड़ी में 3:15 बजे हैं। घंटे की सुई और मिनट की सुई के बीच का न्यून कोण कितना होगा?',
    },
    options: {
      en: ['0°', '7.5°', '15°', '22.5°'],
      hi: ['0°', '7.5°', '15°', '22.5°'],
    },
    correctIndex: 1,
    explanation: {
      en: 'At 3:15, the minute hand is at 90°, while the hour hand has moved a quarter of the way past 3: 90° + (30° × 0.25) = 97.5°. Difference = 7.5°.',
      hi: '3:15 पर मिनट की सुई 90° पर होती है, लेकिन घंटे की सुई 3 से थोड़ा आगे (90° + 7.5° = 97.5°) पहुँच जाती है। अंतर = 7.5°।',
    },
  },
  {
    id: 'log-8',
    category: 'logic',
    difficulty: 'medium',
    question: {
      en: 'Find the missing number in the Fibonacci-style sequence: 1, 1, 2, 3, 5, 8, 13, ?, 34',
      hi: 'फिबोनाची श्रृंखला में लुप्त संख्या बताएं: 1, 1, 2, 3, 5, 8, 13, ?, 34',
    },
    options: {
      en: ['18', '20', '21', '24'],
      hi: ['18', '20', '21', '24'],
    },
    correctIndex: 2,
    explanation: {
      en: 'Each term equals the sum of the two previous terms: 8 + 13 = 21 (and 13 + 21 = 34).',
      hi: 'प्रत्येक संख्या पिछली दो संख्याओं का योग है: 8 + 13 = 21 (और 13 + 21 = 34)।',
    },
  },
  {
    id: 'log-9',
    category: 'logic',
    difficulty: 'hard',
    question: {
      en: 'If 5 machines take 5 minutes to make 5 widgets, how long would 100 machines take to make 100 widgets?',
      hi: 'यदि 5 मशीनें 5 मिनट में 5 खिलौने बनाती हैं, तो 100 मशीनें 100 खिलौने बनाने में कितना समय लेंगी?',
    },
    options: {
      en: ['100 minutes', '20 minutes', '5 minutes', '1 minute'],
      hi: ['100 मिनट', '20 मिनट', '5 मिनट', '1 मिनट'],
    },
    correctIndex: 2,
    explanation: {
      en: 'Each machine makes 1 widget in 5 minutes. Working in parallel, 100 machines make 100 widgets in the same 5 minutes.',
      hi: 'एक मशीन 5 मिनट में 1 खिलौना बनाती है। साथ काम करने पर 100 मशीनें 5 मिनट में ही 100 खिलौने बना लेंगी।',
    },
  },
  {
    id: 'log-10',
    category: 'logic',
    difficulty: 'easy',
    question: {
      en: 'What is 15% of 400?',
      hi: '400 का 15% कितना होता है?',
    },
    options: {
      en: ['45', '50', '60', '75'],
      hi: ['45', '50', '60', '75'],
    },
    correctIndex: 2,
    explanation: {
      en: '10% of 400 is 40, and 5% is 20. Together, 40 + 20 = 60.',
      hi: '400 का 10% = 40 और 5% = 20 होता है। कुल 40 + 20 = 60।',
    },
  },
  {
    id: 'log-11',
    category: 'logic',
    difficulty: 'medium',
    question: {
      en: 'Which fraction is the largest among these four?',
      hi: 'इन चारों में से कौन सा भिन्न (Fraction) सबसे बड़ा है?',
    },
    options: {
      en: ['3/5', '5/8', '2/3', '7/12'],
      hi: ['3/5', '5/8', '2/3', '7/12'],
    },
    correctIndex: 2,
    explanation: {
      en: 'In decimals: 3/5 = 0.60, 5/8 = 0.625, 2/3 ≈ 0.667, and 7/12 ≈ 0.583. So 2/3 is the largest.',
      hi: 'दशमलव में: 3/5 = 0.60, 5/8 = 0.625, 2/3 ≈ 0.667, और 7/12 ≈ 0.583। अतः 2/3 सबसे बड़ा है।',
    },
  },
  {
    id: 'log-12',
    category: 'logic',
    difficulty: 'hard',
    question: {
      en: 'Pointing to a photograph, Asha says, "He is the son of the only daughter of my father." How is the person related to Asha?',
      hi: 'एक तस्वीर की ओर इशारा करते हुए आशा ने कहा, "वह मेरे पिता की इकलौती बेटी का बेटा है।" वह व्यक्ति आशा से किस प्रकार संबंधित है?',
    },
    options: {
      en: ['Brother', 'Nephew', 'Son', 'Cousin'],
      hi: ['भाई', 'भतीजा/भांजा', 'बेटा', 'चचेरा भाई'],
    },
    correctIndex: 2,
    explanation: {
      en: '"The only daughter of my father" refers to Asha herself, so his mother is Asha—making him Asha’s son.',
      hi: '"मेरे पिता की इकलौती बेटी" स्वयं आशा है, इसलिए तस्वीर वाला व्यक्ति आशा का बेटा है।',
    },
  },

  // LITERATURE & ARTS (12)
  {
    id: 'art-1',
    category: 'arts',
    difficulty: 'easy',
    question: {
      en: 'Who wrote the famous Hindi novel "Godan"?',
      hi: 'प्रसिद्ध हिंदी उपन्यास "गोदान" के लेखक कौन हैं?',
    },
    options: {
      en: ['Jaishankar Prasad', 'Munshi Premchand', 'Harivansh Rai Bachchan', 'Ramdhari Singh Dinkar'],
      hi: ['जयशंकर प्रसाद', 'मुंशी प्रेमचंद', 'हरिवंश राय बच्चन', 'रामधारी सिंह दिनकर'],
    },
    correctIndex: 1,
    explanation: {
      en: 'Published in 1936, Munshi Premchand’s "Godan" is considered a masterpiece of modern Hindi literature.',
      hi: '1936 में प्रकाशित मुंशी प्रेमचंद का "गोदान" आधुनिक हिंदी साहित्य की सर्वश्रेष्ठ रचनाओं में गिना जाता है।',
    },
  },
  {
    id: 'art-2',
    category: 'arts',
    difficulty: 'easy',
    question: {
      en: 'How many basic colors are in the traditional visible rainbow spectrum (VIBGYOR)?',
      hi: 'पारंपरिक इंद्रधनुष (VIBGYOR) में मुख्य रूप से कितने रंग होते हैं?',
    },
    options: {
      en: ['5', '6', '7', '8'],
      hi: ['5', '6', '7', '8'],
    },
    correctIndex: 2,
    explanation: {
      en: 'The seven traditional colors are Violet, Indigo, Blue, Green, Yellow, Orange, and Red.',
      hi: 'इंद्रधनुष के 7 रंग बैंगनी, जामुनी, नीला, हरा, पीला, नारंगी और लाल हैं।',
    },
  },
  {
    id: 'art-3',
    category: 'arts',
    difficulty: 'medium',
    question: {
      en: 'Which Indian musical instrument did Pandit Ravi Shankar make world-famous?',
      hi: 'पंडित रविशंकर ने किस भारतीय वाद्ययंत्र को विश्व स्तर पर प्रसिद्ध किया?',
    },
    options: {
      en: ['Tabla', 'Sitar', 'Sarod', 'Santoor'],
      hi: ['तबला', 'सितार', 'सरोद', 'संतूर'],
    },
    correctIndex: 1,
    explanation: {
      en: 'Pandit Ravi Shankar was a legendary Sitar virtuoso and composer who popularized Indian classical music globally.',
      hi: 'पंडित रविशंकर महान सितार वादक थे जिन्होंने भारतीय शास्त्रीय संगीत को दुनिया भर में पहचान दिलाई।',
    },
  },
  {
    id: 'art-4',
    category: 'arts',
    difficulty: 'medium',
    question: {
      en: 'Who wrote the English novel "Malgudi Days" set in a fictional South Indian town?',
      hi: 'काल्पनिक दक्षिण भारतीय कस्बे पर आधारित प्रसिद्ध पुस्तक "मालगुडी डेज़" किसने लिखी?',
    },
    options: {
      en: ['R. K. Narayan', 'Mulk Raj Anand', 'Vikram Seth', 'Ruskin Bond'],
      hi: ['आर. के. नारायण', 'मुल्क राज आनंद', 'विक्रम सेठ', 'रस्किन बॉन्ड'],
    },
    correctIndex: 0,
    explanation: {
      en: 'R. K. Narayan created the beloved town of Malgudi in 1943, illustrating everyday life in India with warmth and humor.',
      hi: 'आर. के. नारायण ने 1943 में मालगुडी डेज़ की रचना की, जो भारतीय जनजीवन की सहज और मनोरंजक झलक दिखाती है।',
    },
  },
  {
    id: 'art-5',
    category: 'arts',
    difficulty: 'easy',
    question: {
      en: 'Who painted the world-famous portrait "Mona Lisa"?',
      hi: 'विश्व प्रसिद्ध चित्र "मोना लिसा" किस कलाकार ने बनाया था?',
    },
    options: {
      en: ['Michelangelo', 'Vincent van Gogh', 'Leonardo da Vinci', 'Pablo Picasso'],
      hi: ['माइकलएंजेलो', 'विंसेंट वैन गॉग', 'लियोनार्डो दा विंची', 'पाब्लो पिकासो'],
    },
    correctIndex: 2,
    explanation: {
      en: 'Italian Renaissance master Leonardo da Vinci painted the Mona Lisa in the early 16th century; it hangs in the Louvre.',
      hi: 'इतालवी कलाकार लियोनार्डो दा विंची ने 16वीं शताब्दी में मोना लिसा बनाया, जो पेरिस के लूव्र संग्रहालय में है।',
    },
  },
  {
    id: 'art-6',
    category: 'arts',
    difficulty: 'medium',
    question: {
      en: 'Which traditional folk painting style originates from the Mithila region of Bihar?',
      hi: 'बिहार के मिथिला क्षेत्र से किस पारंपरिक लोक चित्रकला शैली की शुरुआत हुई?',
    },
    options: {
      en: ['Warli', 'Madhubani', 'Pattachitra', 'Kalamkari'],
      hi: ['वारली', 'मधुबनी', 'पट्टचित्र', 'कलमकारी'],
    },
    correctIndex: 1,
    explanation: {
      en: 'Madhubani (Mithila) art uses natural dyes, intricate geometric patterns, and nature/mythological themes.',
      hi: 'मधुबनी चित्रकला प्राकृतिक रंगों, ज्यामितीय आकृतियों और लोक-कथाओं के चित्रण के लिए प्रसिद्ध है।',
    },
  },
  {
    id: 'art-7',
    category: 'arts',
    difficulty: 'hard',
    question: {
      en: 'Who wrote the autobiographical wings-of-fire classic "Wings of Fire"?',
      hi: 'प्रसिद्ध आत्मकथा "विंग्स ऑफ़ फायर" के लेखक कौन हैं?',
    },
    options: {
      en: ['A. P. J. Abdul Kalam & Arun Tiwari', 'Amartya Sen', 'Vikram Sarabhai', 'Atal Bihari Vajpayee'],
      hi: ['ए. पी. जे. अब्दुल कलाम और अरुण तिवारी', 'अमर्त्य सेन', 'विक्रम साराभाई', 'अटल बिहारी वाजपेयी'],
    },
    correctIndex: 0,
    explanation: {
      en: 'Published in 1999, "Wings of Fire" chronicles Dr. A. P. J. Abdul Kalam’s early life and India’s space and missile journey.',
      hi: '1999 में प्रकाशित "विंग्स ऑफ़ फायर" डॉ. ए. पी. जे. अब्दुल कलाम के जीवन और भारत के अंतरिक्ष व मिसाइल कार्यक्रम की कहानी है।',
    },
  },
  {
    id: 'art-8',
    category: 'arts',
    difficulty: 'medium',
    question: {
      en: 'Which poetic collection earned Rabindranath Tagore the 1913 Nobel Prize in Literature?',
      hi: 'रबींद्रनाथ टैगोर को 1913 में साहित्य का नोबेल पुरस्कार किस काव्य संग्रह के लिए मिला था?',
    },
    options: {
      en: ['Gitanjali', 'Gora', 'Kabuliwala', 'Chokher Bali'],
      hi: ['गीतांजलि', 'गोरा', 'काबुलीवाला', 'चोखेर बाली'],
    },
    correctIndex: 0,
    explanation: {
      en: 'Tagore became the first non-European Nobel Laureate in Literature for the English translation of "Gitanjali".',
      hi: 'टैगोर "गीतांजलि" के लिए साहित्य में नोबेल पुरस्कार पाने वाले पहले गैर-यूरोपीय साहित्यकार बने।',
    },
  },
  {
    id: 'art-9',
    category: 'arts',
    difficulty: 'easy',
    question: {
      en: 'In music, how many pure swaras (notes) form the base of an Indian classical saptak?',
      hi: 'भारतीय शास्त्रीय संगीत के एक सप्तक में कितने मुख्य शुद्ध स्वर होते हैं?',
    },
    options: {
      en: ['5', '7', '9', '12'],
      hi: ['5', '7', '9', '12'],
    },
    correctIndex: 1,
    explanation: {
      en: 'A Saptak consists of seven primary swaras: Sa, Re, Ga, Ma, Pa, Dha, and Ni.',
      hi: 'एक सप्तक में सात मुख्य स्वर होते हैं: सा, रे, ग, म, प, ध, और नि।',
    },
  },
  {
    id: 'art-10',
    category: 'arts',
    difficulty: 'hard',
    question: {
      en: 'Who wrote the Sanskrit play "Abhijnanashakuntalam"?',
      hi: 'संस्कृत नाटक "अभिज्ञानशाकुंतलम्" की रचना किसने की थी?',
    },
    options: {
      en: ['Bhasa', 'Kalidasa', 'Valmiki', 'Banabhatta'],
      hi: ['भास', 'कालिदास', 'वाल्मीकि', 'बाणभट्ट'],
    },
    correctIndex: 1,
    explanation: {
      en: 'Kalidasa, one of ancient India’s greatest Sanskrit poets and dramatists, composed Abhijnanashakuntalam.',
      hi: 'महाकवि कालिदास ने अभिज्ञानशाकुंतलम् की रचना की, जो विश्व साहित्य की अमूल्य कृतियों में से एक है।',
    },
  },
  {
    id: 'art-11',
    category: 'arts',
    difficulty: 'medium',
    question: {
      en: 'Which Japanese art form involves folding paper into intricate figures without cuts or glue?',
      hi: 'कागज़ को बिना काटे या चिपकाए मोड़कर आकृतियाँ बनाने की प्रसिद्ध जापानी कला को क्या कहते हैं?',
    },
    options: {
      en: ['Ikebana', 'Origami', 'Calligraphy', 'Kintsugi'],
      hi: ['इकेबाना', 'ओरिगामी (Origami)', 'सुलेख', 'किंट्सुगी'],
    },
    correctIndex: 1,
    explanation: {
      en: 'Origami comes from Japanese "ori" (folding) and "kami" (paper), turning flat sheets into geometric sculptures.',
      hi: 'ओरिगामी जापानी शब्द "ओरी" (मोड़ना) और "कामी" (कागज़) से बना है।',
    },
  },
  {
    id: 'art-12',
    category: 'arts',
    difficulty: 'easy',
    question: {
      en: 'Who is the author of the famous Hindi poem "Madhushala"?',
      hi: 'प्रसिद्ध हिंदी काव्य कृति "मधुशाला" के रचयिता कौन हैं?',
    },
    options: {
      en: ['Sumitranandan Pant', 'Harivansh Rai Bachchan', 'Suryakant Tripathi Nirala', 'Mahadevi Verma'],
      hi: ['सुमित्रानंदन पंत', 'हरिवंश राय बच्चन', 'सूर्यकांत त्रिपाठी निराला', 'महादेवी वर्मा'],
    },
    correctIndex: 1,
    explanation: {
      en: 'Published in 1935, Harivansh Rai Bachchan’s "Madhushala" remains one of Hindi poetry’s most celebrated works.',
      hi: '1935 में प्रकाशित हरिवंश राय बच्चन की "मधुशाला" हिंदी कविता की अत्यंत लोकप्रिय रचना है।',
    },
  },
];
