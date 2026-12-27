// Typical values per 100 g: [calories, protein, carbs, fat]. These are ESTIMATES, not lab values.
const FOODS = `egg,eggs,بيض,بيضة|143,12.6,0.7,9.5
egg white,بياض البيض|52,10.9,0.7,0.2
bread,white bread,toast,خبز,توست|265,9,49,3.2
brown bread,whole wheat bread,خبز اسمر|247,13,41,3.4
white rice,rice,cooked rice,رز,ارز,رز مطبوخ|130,2.7,28,0.3
uncooked rice,رز ني|360,7,79,0.7
pasta,cooked pasta,مكرونة,معكرونة,مكرونه مطبوخة|158,5.8,31,0.9
dry pasta,مكرونة نية|371,13,75,1.5
couscous,cooked couscous,كسكسي,كسكس|112,3.8,23,0.2
bazin,بازين|180,5,38,1
oats,oatmeal,شوفان|389,16.9,66,6.9
flour,دقيق,طحين|364,10,76,1
semolina,سميد|360,12.7,73,1.1
potato,potatoes,boiled potato,بطاطا,بطاطس|87,1.9,20,0.1
fries,french fries,بطاطا مقلية|312,3.4,41,15
sweet potato,بطاطا حلوة|90,2,21,0.2
chicken,chicken breast,دجاج,صدر دجاج|165,31,0,3.6
chicken thigh,فخذ دجاج|209,26,0,10.9
beef,minced beef,لحم,لحم بقري,لحم مفروم|250,26,0,15
lamb,لحم خروف,لحم ضاني,لحم غنم|294,25,0,21
tuna,تن,تونة,تونه|132,28,0,1
tuna in oil,تن بالزيت|198,29,0,8
fish,حوت,سمك|128,26,0,2.7
salmon,سلمون|208,20,0,13
shrimp,جمبري|99,24,0.2,0.3
liver,كبدة,كبده|175,27,4,5
milk,full fat milk,حليب|61,3.2,4.8,3.3
low fat milk,حليب خالي الدسم|42,3.4,5,1
yogurt,yoghurt,زبادي|61,3.5,4.7,3.3
greek yogurt,زبادي يوناني|97,9,3.6,5
laban,buttermilk,لبن|40,3.3,4.8,0.9
cheese,cheddar,جبنة,جبن|403,25,1.3,33
white cheese,feta,جبنة بيضاء|264,14,4,21
mozzarella,موزاريلا|280,28,3,17
cream cheese,جبنة كريمي|342,6,4,34
labneh,لبنة|170,8,5,13
cream,قشطة,كريمة|292,2.1,3,30
butter,زبدة|717,0.9,0.1,81
ghee,سمن|900,0,0,100
olive oil,oil,زيت زيتون,زيت|884,0,0,100
mayonnaise,مايونيز|680,1,0.6,75
ketchup,كاتشب|101,1,27,0.1
harissa,هريسة|80,3,12,3
tomato paste,معجون طماطم|82,4.3,19,0.5
tomato,tomatoes,طماطم|18,0.9,3.9,0.2
cucumber,خيار|15,0.7,3.6,0.1
onion,بصل|40,1.1,9.3,0.1
garlic,ثوم|149,6.4,33,0.5
pepper,bell pepper,فلفل|26,1,6,0.3
carrot,carrots,جزر|41,0.9,10,0.2
lettuce,خس|15,1.4,2.9,0.2
spinach,سبانخ|23,2.9,3.6,0.4
zucchini,courgette,كوسا,قرع|17,1.2,3.1,0.3
eggplant,باذنجان|25,1,6,0.2
broccoli,بروكلي|34,2.8,7,0.4
mushroom,mushrooms,فطر,مشروم|22,3.1,3.3,0.3
corn,ذرة|96,3.4,21,1.5
peas,بازلاء,بسلة|81,5.4,14,0.4
chickpeas,حمص|164,8.9,27,2.6
hummus,حمص بالطحينة|166,7.9,14,9.6
lentils,cooked lentils,عدس|116,9,20,0.4
beans,fava beans,فول|110,7.6,20,0.4
white beans,فاصوليا|139,9.7,25,0.4
tahini,طحينة|595,17,21,54
avocado,افوكادو|160,2,9,15
banana,موز|89,1.1,23,0.3
apple,تفاح|52,0.3,14,0.2
orange,برتقال|47,0.9,12,0.1
strawberry,strawberries,فراولة|32,0.7,7.7,0.3
grapes,عنب|69,0.7,18,0.2
watermelon,دلاع,بطيخ|30,0.6,7.6,0.2
melon,شمام,كنتالوب|34,0.8,8,0.2
peach,خوخ|39,0.9,10,0.3
pomegranate,رمان|83,1.7,19,1.2
fig,figs,تين,كرموس|74,0.8,19,0.3
dates,date,تمر|282,2.5,75,0.4
raisins,زبيب|299,3.1,79,0.5
lemon,ليمون|29,1.1,9,0.3
almonds,لوز|579,21,22,50
walnuts,جوز,عين الجمل|654,15,14,65
peanuts,فول سوداني,كاكاوية|567,26,16,49
peanut butter,زبدة فول سوداني|588,25,20,50
cashews,كاجو|553,18,30,44
pistachios,فستق|560,20,28,45
chia seeds,chia,بذور الشيا|486,17,42,31
honey,عسل|304,0.3,82,0
sugar,سكر|387,0,100,0
jam,مربى|278,0.4,69,0.1
nutella,نوتيلا|539,6.3,58,31
chocolate,شوكولاتة,شكلاطة|546,4.9,61,31
dark chocolate,شوكولاتة داكنة|598,7.8,46,43
biscuit,biscuits,بسكويت|480,6,66,21
cake,كيك,كيكة|370,5,53,15
croissant,كرواسون|406,8,46,21
pizza,بيتزا|266,11,33,10
burger,برجر|295,17,24,14
soup,شربة,شوربة|60,3,7,2
coffee,black coffee,قهوة|1,0.1,0,0
tea,شاي,طاهي|1,0,0.3,0
juice,orange juice,عصير|45,0.7,10,0.2
water,ماء,مية|0,0,0,0`.split('\n').map(l => { const [n, v] = l.split('|'); return { names: n.split(','), v: v.split(',').map(Number) }; });
const normFood = s => String(s || '').trim().toLowerCase().replace(/[\u064B-\u065F\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ');
const FOOD_MAP = new Map();
FOODS.forEach(f => f.names.forEach(n => FOOD_MAP.set(normFood(n), f.v)));
