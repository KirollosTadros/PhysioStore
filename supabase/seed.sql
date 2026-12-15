-- Sample data for development and demos. Brands and products are fictional
-- placeholders; replace them with the client's real catalogue.

insert into public.governorates (slug, name_ar, name_en, delivery_fee, sort_order) values
  ('cairo', 'القاهرة', 'Cairo', 10000, 1),
  ('giza', 'الجيزة', 'Giza', 10000, 2),
  ('alexandria', 'الإسكندرية', 'Alexandria', 15000, 3),
  ('qalyubia', 'القليوبية', 'Qalyubia', 12000, 4),
  ('dakahlia', 'الدقهلية', 'Dakahlia', 17500, 5),
  ('sharqia', 'الشرقية', 'Sharqia', 17500, 6),
  ('gharbia', 'الغربية', 'Gharbia', 17500, 7),
  ('monufia', 'المنوفية', 'Monufia', 17500, 8),
  ('beheira', 'البحيرة', 'Beheira', 17500, 9),
  ('ismailia', 'الإسماعيلية', 'Ismailia', 20000, 10),
  ('suez', 'السويس', 'Suez', 20000, 11),
  ('port-said', 'بورسعيد', 'Port Said', 20000, 12),
  ('faiyum', 'الفيوم', 'Faiyum', 20000, 13),
  ('beni-suef', 'بني سويف', 'Beni Suef', 22500, 14),
  ('minya', 'المنيا', 'Minya', 25000, 15),
  ('asyut', 'أسيوط', 'Asyut', 27500, 16),
  ('sohag', 'سوهاج', 'Sohag', 30000, 17),
  ('qena', 'قنا', 'Qena', 30000, 18),
  ('luxor', 'الأقصر', 'Luxor', 32500, 19),
  ('aswan', 'أسوان', 'Aswan', 35000, 20);

insert into public.body_parts (slug, name_ar, name_en, sort_order) values
  ('neck', 'الرقبة', 'Neck', 1),
  ('shoulder', 'الكتف', 'Shoulder', 2),
  ('back', 'الظهر', 'Back', 3),
  ('wrist', 'الرسغ واليد', 'Wrist and hand', 4),
  ('knee', 'الركبة', 'Knee', 5),
  ('ankle', 'الكاحل والقدم', 'Ankle and foot', 6);

insert into public.categories (slug, name_ar, name_en, description_ar, description_en, sort_order) values
  ('electrotherapy', 'العلاج الكهربائي', 'Electrotherapy', 'أجهزة TENS وEMS والتداخل لتخفيف الألم وتنشيط العضلات.', 'TENS, EMS and interferential units for pain relief and muscle activation.', 1),
  ('ultrasound', 'الموجات فوق الصوتية', 'Ultrasound', 'أجهزة علاج بالموجات فوق الصوتية للعيادات والمنزل.', 'Therapeutic ultrasound for clinics and home care.', 2),
  ('laser', 'العلاج بالليزر', 'Laser therapy', 'ليزر منخفض وعالي الشدة لإصلاح الأنسجة.', 'Low and high intensity laser for tissue repair.', 3),
  ('rehabilitation', 'التأهيل والتمارين', 'Rehabilitation', 'أدوات تمارين وتوازن لإعادة التأهيل.', 'Exercise and balance tools for rehabilitation.', 4),
  ('supports', 'الدعامات والجبائر', 'Supports and braces', 'دعامات للركبة والظهر والرقبة والرسغ والكاحل.', 'Braces for knee, back, neck, wrist and ankle.', 5),
  ('heat-cold', 'العلاج بالحرارة والبرودة', 'Heat and cold', 'أجهزة الكمادات الساخنة والباردة.', 'Hot and cold pack units.', 6);

insert into public.categories (parent_id, slug, name_ar, name_en, sort_order)
select c.id, v.slug, v.name_ar, v.name_en, v.sort_order
from (values
  ('electrotherapy', 'tens-ems', 'أجهزة TENS و EMS', 'TENS and EMS units', 1),
  ('electrotherapy', 'interferential', 'أجهزة التيار المتداخل', 'Interferential units', 2),
  ('rehabilitation', 'exercise', 'أدوات التمارين', 'Exercise equipment', 1),
  ('rehabilitation', 'balance', 'التوازن والثبات', 'Balance and stability', 2),
  ('supports', 'knee-supports', 'دعامات الركبة', 'Knee supports', 1),
  ('supports', 'back-supports', 'دعامات الظهر', 'Back supports', 2),
  ('supports', 'neck-wrist', 'الرقبة والرسغ', 'Neck and wrist', 3),
  ('supports', 'ankle-supports', 'دعامات الكاحل', 'Ankle supports', 4)
) as v(parent, slug, name_ar, name_en, sort_order)
join public.categories c on c.slug = v.parent;

insert into public.brands (name, slug) values
  ('Kinetra', 'kinetra'),
  ('Medora', 'medora'),
  ('Lumora', 'lumora'),
  ('Ortholine', 'ortholine'),
  ('Vitalis Rehab', 'vitalis-rehab'),
  ('Thermacore', 'thermacore');

-- Products are inserted as drafts, given images and categories, then published,
-- because publishing requires both (CAT-6).
insert into public.products (slug, sku, model_number, brand_id, name_ar, name_en, short_ar, short_en,
  description_ar, description_en, price_min, price_max, warranty_months, specs, availability, is_featured, created_at)
select v.slug, v.sku, v.model, b.id, v.name_ar, v.name_en, v.short_ar, v.short_en, v.desc_ar, v.desc_en,
       v.pmin * 100, v.pmax * 100, v.warranty, v.specs::jsonb, v.avail::public.product_availability, v.featured,
       now() - (v.age || ' days')::interval
from (values
  ('kinetra-duo-tens-ems', 'KIN-DUO-02', 'DUO-2', 'kinetra',
   'جهاز كينترا دو للتنبيه الكهربائي TENS و EMS', 'Kinetra Duo TENS and EMS Unit',
   'جهاز محمول بقناتين لتخفيف الألم وتقوية العضلات في المنزل.', 'Two-channel portable unit for pain relief and muscle strengthening at home.',
   'جهاز صغير يعمل بالبطارية يجمع بين التنبيه العصبي الكهربائي عبر الجلد (TENS) لتخفيف الألم والتنبيه العضلي الكهربائي (EMS) لتقوية العضلات. يتضمن 24 برنامجًا جاهزًا، وشاشة واضحة، وأربع أقطاب لاصقة قابلة لإعادة الاستخدام.',
   'A compact, battery-powered unit that combines transcutaneous electrical nerve stimulation (TENS) for pain relief with electrical muscle stimulation (EMS) for strengthening. It includes 24 preset programmes, a clear display and four reusable electrode pads.',
   2400, 3200, 12,
   '[{"labelEn":"Channels","labelAr":"القنوات","valueEn":"2","valueAr":"2"},{"labelEn":"Programmes","labelAr":"البرامج","valueEn":"24 presets","valueAr":"24 برنامجًا"},{"labelEn":"Power","labelAr":"الطاقة","valueEn":"Rechargeable battery","valueAr":"بطارية قابلة للشحن"},{"labelEn":"In the box","labelAr":"المحتويات","valueEn":"Unit, 4 pads, 2 leads, charger","valueAr":"الجهاز، 4 أقطاب، سلكان، شاحن"}]',
   'available', true, 3),
  ('medora-if4-interferential', 'MED-IF4', 'IF-4', 'medora',
   'جهاز ميدورا IF-4 للعلاج بالتيار المتداخل', 'Medora IF-4 Interferential Therapy Unit',
   'جهاز عيادة بأربع قنوات للتيار المتداخل وTENS والتيار الروسي.', 'Four-channel clinic unit for interferential, TENS and Russian current.',
   'جهاز مكتبي للعيادات بشاشة لمس ملونة، يوفر التيار المتداخل رباعي وثنائي الأقطاب، وTENS، والتيار الروسي، والتيار المباشر. يحفظ بروتوكولات المرضى ويتيح تشغيل قناتين مستقلتين لمريضين.',
   'A tabletop clinic unit with a colour touch screen. It delivers quadripolar and bipolar interferential, TENS, Russian and direct current, stores patient protocols and runs two independent channel pairs for two patients.',
   38000, 46000, 24,
   '[{"labelEn":"Channels","labelAr":"القنوات","valueEn":"4 (2 independent pairs)","valueAr":"4 (زوجان مستقلان)"},{"labelEn":"Display","labelAr":"الشاشة","valueEn":"7 inch colour touch screen","valueAr":"شاشة لمس ملونة 7 بوصات"},{"labelEn":"Currents","labelAr":"أنواع التيار","valueEn":"IFC, TENS, Russian, DC","valueAr":"متداخل، TENS، روسي، مباشر"},{"labelEn":"Power","labelAr":"الطاقة","valueEn":"220 V mains","valueAr":"كهرباء 220 فولت"}]',
   'available', true, 9),
  ('medora-sonic-3-ultrasound', 'MED-SON3', 'SONIC-3', 'medora',
   'جهاز ميدورا سونيك 3 للعلاج بالموجات فوق الصوتية', 'Medora Sonic 3 Ultrasound Therapy Device',
   'موجات فوق صوتية بتردد 1 و3 ميجاهرتز مع رأسين للعلاج.', '1 and 3 MHz therapeutic ultrasound with two treatment heads.',
   'جهاز علاج بالموجات فوق الصوتية للعيادات، يعمل بترددي 1 و3 ميجاهرتز بنمط مستمر ونبضي. يأتي برأس كبير 5 سم² ورأس صغير 1 سم² للمناطق الدقيقة مثل الرسغ والكاحل.',
   'A clinic ultrasound therapy device working at 1 and 3 MHz in continuous and pulsed modes. Supplied with a large 5 cm² head and a small 1 cm² head for small areas such as the wrist and ankle.',
   24000, 31000, 24,
   '[{"labelEn":"Frequency","labelAr":"التردد","valueEn":"1 MHz and 3 MHz","valueAr":"1 و3 ميجاهرتز"},{"labelEn":"Heads","labelAr":"رؤوس العلاج","valueEn":"5 cm² and 1 cm²","valueAr":"5 سم² و1 سم²"},{"labelEn":"Modes","labelAr":"الأنماط","valueEn":"Continuous, pulsed 10–100%","valueAr":"مستمر، ونبضي 10–100%"}]',
   'available', true, 14),
  ('kinetra-sonohome-portable', 'KIN-SONO-H', 'SONOHOME', 'kinetra',
   'جهاز كينترا سونوهوم المحمول للموجات فوق الصوتية', 'Kinetra SonoHome Portable Ultrasound',
   'جهاز موجات فوق صوتية محمول للاستخدام المنزلي بعد استشارة المعالج.', 'Handheld ultrasound for home use after advice from your therapist.',
   'جهاز محمول بتردد 1 ميجاهرتز مع مؤقت تلقائي وإيقاف آمن عند فقدان التلامس مع الجلد. مناسب لمتابعة العلاج في المنزل وفق خطة المعالج.',
   'A handheld 1 MHz device with an automatic timer and safety cut-off when skin contact is lost. Suited to continuing treatment at home under your therapist''s plan.',
   6500, 8000, 12,
   '[{"labelEn":"Frequency","labelAr":"التردد","valueEn":"1 MHz","valueAr":"1 ميجاهرتز"},{"labelEn":"Timer","labelAr":"المؤقت","valueEn":"5, 10, 15 minutes","valueAr":"5 و10 و15 دقيقة"},{"labelEn":"Weight","labelAr":"الوزن","valueEn":"240 g","valueAr":"240 جم"}]',
   'available', true, 20),
  ('lumora-hil-12-laser', 'LUM-HIL12', 'HIL-12', 'lumora',
   'نظام لومورا HIL 12 للعلاج بالليزر عالي الشدة', 'Lumora HIL 12 High-Intensity Laser System',
   'ليزر عالي الشدة بقوة 12 واط للعيادات والمراكز.', '12 W high-intensity laser for clinics and centres.',
   'نظام ليزر علاجي عالي الشدة على عربة متحركة، بشاشة لمس وبروتوكولات جاهزة حسب المنطقة والحالة، مع نظارات حماية للمريض والمعالج. يُستخدم بواسطة أخصائي مدرب فقط.',
   'A high-intensity therapy laser on a mobile cart, with a touch screen, preset protocols by body area and condition, and safety glasses for patient and therapist. For use by trained professionals only.',
   180000, 240000, 24,
   '[{"labelEn":"Output","labelAr":"القدرة","valueEn":"Up to 12 W","valueAr":"حتى 12 واط"},{"labelEn":"Wavelength","labelAr":"الطول الموجي","valueEn":"980 nm","valueAr":"980 نانومتر"},{"labelEn":"Protocols","labelAr":"البروتوكولات","valueEn":"60 presets","valueAr":"60 بروتوكولًا"},{"labelEn":"Use","labelAr":"الاستخدام","valueEn":"Professional only","valueAr":"للمتخصصين فقط"}]',
   'on_request', true, 30),
  ('lumora-lllt-handheld', 'LUM-LLLT', 'LLLT-H', 'lumora',
   'جهاز لومورا المحمول لليزر منخفض الشدة', 'Lumora Handheld Low-Level Laser',
   'ليزر منخفض الشدة محمول للمناطق الصغيرة.', 'Handheld low-level laser for small treatment areas.',
   'جهاز ليزر منخفض الشدة يعمل بالبطارية، مناسب لعلاج نقاط الألم والأوتار في المناطق الصغيرة. يتضمن مؤقتًا ومفتاح أمان.',
   'A battery-powered low-level laser suited to trigger points and tendons in small areas. Includes a timer and safety key.',
   14000, 18000, 12,
   '[{"labelEn":"Output","labelAr":"القدرة","valueEn":"500 mW","valueAr":"500 ميلي واط"},{"labelEn":"Wavelength","labelAr":"الطول الموجي","valueEn":"808 nm","valueAr":"808 نانومتر"},{"labelEn":"Battery","labelAr":"البطارية","valueEn":"About 2 hours","valueAr":"حوالي ساعتين"}]',
   'available', false, 25),
  ('thermacore-hydrocollator-8', 'THC-HYD8', 'HYD-8', 'thermacore',
   'جهاز ثيرماكور لتسخين الكمادات (8 كمادات)', 'Thermacore Hot Pack Heating Unit, 8 packs',
   'خزان ستانلس ستيل يحفظ 8 كمادات ساخنة جاهزة للاستخدام.', 'Stainless steel tank that keeps 8 hot packs ready to use.',
   'وحدة تسخين للكمادات الساخنة بخزان من الستانلس ستيل وتحكم رقمي في الحرارة. تتسع لثماني كمادات قياسية وتأتي مع أربع كمادات.',
   'A hot pack heating unit with a stainless steel tank and digital temperature control. Holds eight standard packs and comes with four.',
   17000, 21000, 12,
   '[{"labelEn":"Capacity","labelAr":"السعة","valueEn":"8 standard packs","valueAr":"8 كمادات قياسية"},{"labelEn":"Temperature","labelAr":"الحرارة","valueEn":"Up to 80 °C","valueAr":"حتى 80 درجة مئوية"},{"labelEn":"Included","labelAr":"المرفقات","valueEn":"4 hot packs","valueAr":"4 كمادات"}]',
   'available', false, 40),
  ('ortholine-hinged-knee-brace', 'ORT-KNEE-H', 'KH-200', 'ortholine',
   'دعامة أورثولاين للركبة بمفصل', 'Ortholine Hinged Knee Brace',
   'دعامة ركبة بمفصلين جانبيين لثبات أفضل بعد الإصابة.', 'Knee brace with side hinges for stability after injury.',
   'دعامة ركبة من النيوبرين القابل للتنفس مع مفصلين جانبيين من الألومنيوم وأحزمة لاصقة قابلة للتعديل. تساعد على الثبات بعد إصابات الأربطة وأثناء العودة للنشاط.',
   'A breathable neoprene knee brace with aluminium side hinges and adjustable hook-and-loop straps. Helps stability after ligament injuries and during return to activity.',
   1200, 1600, 6,
   '[{"labelEn":"Sizes","labelAr":"المقاسات","valueEn":"S, M, L, XL","valueAr":"S وM وL وXL"},{"labelEn":"Material","labelAr":"الخامة","valueEn":"Breathable neoprene","valueAr":"نيوبرين قابل للتنفس"},{"labelEn":"Hinges","labelAr":"المفاصل","valueEn":"Aluminium, both sides","valueAr":"ألومنيوم على الجانبين"}]',
   'available', true, 5),
  ('ortholine-lumbar-support', 'ORT-LUMB', 'LS-110', 'ortholine',
   'حزام أورثولاين لدعم أسفل الظهر', 'Ortholine Lumbar Support Belt',
   'حزام لأسفل الظهر بدعامات مرنة وشد مزدوج.', 'Lower back belt with flexible stays and double pull straps.',
   'حزام لدعم أسفل الظهر بأربع دعامات خلفية مرنة وأحزمة شد مزدوجة لضبط الضغط. مناسب للعمل الطويل والجلوس والتعافي من آلام الظهر.',
   'A lower back belt with four flexible rear stays and double pull straps to adjust compression. Suited to long working hours, sitting and recovery from back pain.',
   650, 900, 6,
   '[{"labelEn":"Sizes","labelAr":"المقاسات","valueEn":"M, L, XL","valueAr":"M وL وXL"},{"labelEn":"Stays","labelAr":"الدعامات","valueEn":"4 flexible","valueAr":"4 مرنة"}]',
   'available', true, 12),
  ('ortholine-wrist-splint', 'ORT-WRIST', 'WS-30', 'ortholine',
   'جبيرة أورثولاين للرسغ', 'Ortholine Wrist Splint',
   'جبيرة رسغ بدعامة معدنية لمتلازمة النفق الرسغي.', 'Wrist splint with a metal stay for carpal tunnel syndrome.',
   'جبيرة رسغ خفيفة بدعامة معدنية قابلة للتشكيل تحفظ الرسغ في وضع محايد أثناء النوم والعمل. متوفرة لليد اليمنى واليسرى.',
   'A light wrist splint with a shapeable metal stay that keeps the wrist neutral during sleep and work. Available for the left and right hand.',
   400, 400, 3,
   '[{"labelEn":"Side","labelAr":"الجهة","valueEn":"Left or right","valueAr":"يسار أو يمين"},{"labelEn":"Sizes","labelAr":"المقاسات","valueEn":"S/M, L/XL","valueAr":"S/M وL/XL"}]',
   'available', false, 8),
  ('ortholine-soft-cervical-collar', 'ORT-COLL', 'CC-10', 'ortholine',
   'رقبة طبية أورثولاين لينة', 'Ortholine Soft Cervical Collar',
   'رقبة طبية من الإسفنج لدعم خفيف وراحة للرقبة.', 'Foam collar for gentle support and neck comfort.',
   'رقبة طبية من الإسفنج المغطى بقماش قطني ناعم، تغلق بشريط لاصق في الخلف. تقدم دعمًا خفيفًا بعد الإجهاد أو التشنج.',
   'A foam collar covered in soft cotton fabric that closes with a hook-and-loop strap at the back. Offers gentle support after strain or spasm.',
   220, 300, 3,
   '[{"labelEn":"Heights","labelAr":"الارتفاع","valueEn":"7.5 cm and 10 cm","valueAr":"7.5 سم و10 سم"}]',
   'available', false, 16),
  ('ortholine-ankle-stirrup', 'ORT-ANK', 'AS-40', 'ortholine',
   'دعامة أورثولاين للكاحل', 'Ortholine Ankle Stirrup Brace',
   'دعامة كاحل بجانبين مبطنين بالهواء بعد الالتواء.', 'Ankle brace with air-padded sides after a sprain.',
   'دعامة كاحل بجانبين صلبين مبطنين بوسائد هوائية، تحد من الالتواء الجانبي وتسمح بالمشي. تلبس داخل الحذاء.',
   'An ankle brace with rigid, air-padded sides that limits sideways rolling while allowing walking. Fits inside a shoe.',
   750, 950, 6,
   '[{"labelEn":"Fit","labelAr":"المقاس","valueEn":"One size, left or right","valueAr":"مقاس واحد، يسار أو يمين"}]',
   'available', false, 22),
  ('vitalis-resistance-band-set', 'VIT-BAND5', 'RB-5', 'vitalis-rehab',
   'مجموعة أحزمة مقاومة فيتاليس (5 مستويات)', 'Vitalis Resistance Band Set, 5 levels',
   'خمسة أحزمة مقاومة بألوان مميزة لكل مستوى.', 'Five colour-coded resistance bands, light to extra heavy.',
   'مجموعة من خمسة أحزمة مطاطية خالية من اللاتكس بمستويات مقاومة متدرجة، مع حقيبة ودليل تمارين مصور للتأهيل المنزلي.',
   'Five latex-free bands with graded resistance, plus a carry bag and an illustrated exercise guide for home rehabilitation.',
   450, 650, 3,
   '[{"labelEn":"Levels","labelAr":"المستويات","valueEn":"5, colour coded","valueAr":"5 بألوان مميزة"},{"labelEn":"Material","labelAr":"الخامة","valueEn":"Latex-free TPE","valueAr":"TPE خالٍ من اللاتكس"}]',
   'available', true, 2),
  ('vitalis-balance-board', 'VIT-BAL', 'BB-40', 'vitalis-rehab',
   'لوح توازن فيتاليس', 'Vitalis Wobble Balance Board',
   'لوح توازن دائري لتمارين الكاحل والركبة.', 'Round wobble board for ankle and knee exercises.',
   'لوح توازن دائري بقطر 40 سم بسطح مانع للانزلاق وقاعدة نصف كروية. يستخدم لتحسين الثبات والإحساس بالمفصل بعد إصابات الكاحل والركبة.',
   'A 40 cm round wobble board with a non-slip top and half-dome base. Used to improve stability and joint awareness after ankle and knee injuries.',
   900, 1300, 6,
   '[{"labelEn":"Diameter","labelAr":"القطر","valueEn":"40 cm","valueAr":"40 سم"},{"labelEn":"Maximum load","labelAr":"أقصى حمل","valueEn":"150 kg","valueAr":"150 كجم"}]',
   'available', false, 11),
  ('vitalis-foam-roller-45', 'VIT-ROLL45', 'FR-45', 'vitalis-rehab',
   'أسطوانة فيتاليس الإسفنجية 45 سم', 'Vitalis Firm Foam Roller, 45 cm',
   'أسطوانة إسفنجية متوسطة الصلابة لتدليك العضلات.', 'Medium-firm foam roller for muscle release.',
   'أسطوانة من الإسفنج عالي الكثافة بطول 45 سم وسطح منقوش، لتدليك العضلات وتمارين الإطالة والتوازن.',
   'A 45 cm high-density foam roller with a textured surface for muscle release, stretching and balance work.',
   380, 520, null,
   '[{"labelEn":"Length","labelAr":"الطول","valueEn":"45 cm","valueAr":"45 سم"},{"labelEn":"Firmness","labelAr":"الصلابة","valueEn":"Medium-firm","valueAr":"متوسطة"}]',
   'available', false, 7)
) as v(slug, sku, model, brand, name_ar, name_en, short_ar, short_en, desc_ar, desc_en, pmin, pmax, warranty, specs, avail, featured, age)
join public.brands b on b.slug = v.brand;

insert into public.product_images (product_id, path, alt_ar, alt_en, sort_order)
select p.id, '/samples/' || p.slug || '.svg', p.name_ar, p.name_en, 0 from public.products p
union all
select p.id, '/samples/' || p.slug || '-detail.svg', p.name_ar || ' (تفاصيل)', p.name_en || ' (detail)', 1 from public.products p;

insert into public.product_categories (product_id, category_id)
select p.id, c.id
from (values
  ('kinetra-duo-tens-ems', 'tens-ems'),
  ('medora-if4-interferential', 'interferential'),
  ('medora-sonic-3-ultrasound', 'ultrasound'),
  ('kinetra-sonohome-portable', 'ultrasound'),
  ('lumora-hil-12-laser', 'laser'),
  ('lumora-lllt-handheld', 'laser'),
  ('thermacore-hydrocollator-8', 'heat-cold'),
  ('ortholine-hinged-knee-brace', 'knee-supports'),
  ('ortholine-lumbar-support', 'back-supports'),
  ('ortholine-wrist-splint', 'neck-wrist'),
  ('ortholine-soft-cervical-collar', 'neck-wrist'),
  ('ortholine-ankle-stirrup', 'ankle-supports'),
  ('vitalis-resistance-band-set', 'exercise'),
  ('vitalis-balance-board', 'balance'),
  ('vitalis-foam-roller-45', 'exercise')
) as v(product, category)
join public.products p on p.slug = v.product
join public.categories c on c.slug = v.category;

insert into public.product_body_parts (product_id, body_part_id)
select p.id, bp.id
from (values
  ('kinetra-duo-tens-ems', 'back'), ('kinetra-duo-tens-ems', 'neck'), ('kinetra-duo-tens-ems', 'shoulder'), ('kinetra-duo-tens-ems', 'knee'),
  ('medora-if4-interferential', 'back'), ('medora-if4-interferential', 'knee'), ('medora-if4-interferential', 'shoulder'),
  ('medora-sonic-3-ultrasound', 'shoulder'), ('medora-sonic-3-ultrasound', 'knee'), ('medora-sonic-3-ultrasound', 'ankle'), ('medora-sonic-3-ultrasound', 'wrist'),
  ('kinetra-sonohome-portable', 'shoulder'), ('kinetra-sonohome-portable', 'knee'),
  ('lumora-hil-12-laser', 'back'), ('lumora-hil-12-laser', 'knee'), ('lumora-hil-12-laser', 'shoulder'),
  ('lumora-lllt-handheld', 'wrist'), ('lumora-lllt-handheld', 'ankle'),
  ('thermacore-hydrocollator-8', 'back'), ('thermacore-hydrocollator-8', 'neck'),
  ('ortholine-hinged-knee-brace', 'knee'),
  ('ortholine-lumbar-support', 'back'),
  ('ortholine-wrist-splint', 'wrist'),
  ('ortholine-soft-cervical-collar', 'neck'),
  ('ortholine-ankle-stirrup', 'ankle'),
  ('vitalis-resistance-band-set', 'shoulder'), ('vitalis-resistance-band-set', 'knee'),
  ('vitalis-balance-board', 'ankle'), ('vitalis-balance-board', 'knee'),
  ('vitalis-foam-roller-45', 'back')
) as v(product, part)
join public.products p on p.slug = v.product
join public.body_parts bp on bp.slug = v.part;

update public.products set status = 'published';

-- One draft that customers must never see (acceptance test 14).
insert into public.products (slug, sku, brand_id, name_ar, name_en, short_en, price_min, price_max, status)
select 'kinetra-ems-pro-draft', 'KIN-EMSPRO', b.id, 'كينترا EMS برو', 'Kinetra EMS Pro', 'Draft product, not ready', 500000, 700000, 'draft'
from public.brands b where b.slug = 'kinetra';

update public.categories c set image_path = '/samples/' || v.product || '.svg'
from (values
  ('electrotherapy', 'kinetra-duo-tens-ems'),
  ('ultrasound', 'medora-sonic-3-ultrasound'),
  ('laser', 'lumora-hil-12-laser'),
  ('rehabilitation', 'vitalis-balance-board'),
  ('supports', 'ortholine-hinged-knee-brace'),
  ('heat-cold', 'thermacore-hydrocollator-8')
) as v(category, product)
where c.slug = v.category;

-- Private provider data (staff only).
insert into public.providers (name, contact_name, phone, notes) values
  ('Nile Medical Supplies', 'Ahmed Samir', '+201001234567', 'Main supplier for electrotherapy and ultrasound.'),
  ('Delta Ortho Trading', 'Mona Fathy', '+201112345678', 'Supports and braces. Delivers within 2 days in Cairo.'),
  ('Alex Rehab Equipment', 'Karim Adel', '+201223456789', 'Laser and heavy clinic equipment.');

insert into public.product_providers (product_id, provider_id, last_cost, checked_at, is_preferred)
select p.id, pr.id, (p.price_min * 0.85)::int, now() - interval '5 days', true
from public.products p
join public.providers pr on pr.name = case
  when p.slug like 'ortholine%' or p.slug like 'vitalis%' then 'Delta Ortho Trading'
  when p.slug like 'lumora%' or p.slug like 'thermacore%' then 'Alex Rehab Equipment'
  else 'Nile Medical Supplies' end
where p.status = 'published';
