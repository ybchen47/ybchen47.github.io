// Map metres, y is the focal height above the local ground. Angles in degrees.
// Each shot ends with a short orbit, dolly or tilt while the caption is shown.
const landmarks = 'https://www.conferencecentre.cuhk.edu.hk/tc/planner-resources/guide-for-foreign-visitors/explore-cuhk/landmarks/';
const colleges = 'https://www.cuhk.edu.hk/tc/college/system.html';
const walk = 'https://www.scu.cuhk.edu.hk/wp-content/uploads/useful-information/Campus-Map-Walking-Routes-Aug-2025.pdf';
const station = 'https://rct.cuhk.edu.hk/wp-content/uploads/2025/11/Getting-to-Yasumoto-International-Academic-Park-YIA.pdf';
const asia = 'https://www.na.cuhk.edu.hk/college-life/campus-environment/?lang=zh-hant';
function shot(zh,en,description,source,x,z,y,distance,heading,pitch,hold,motion) {
  return {zh,en,description,source,x,z,y,distance,heading,pitch,hold,motion};
}
export const stops = {
  station:shot('大學站','University Station','從東鐵綫大學站 A 出口可前往中大。先認一認鐵路與山坡之間的校園入口。',station,
    341,625,8,320,-125,46,5,'in'),
  yia:shot('康本國際學術園','Yasumoto International Academic Park','由大學站上山，康本國際學術園的多層扶手電梯連接不同高度的步行路線。',walk,
    424,396,35,249,35,51,5.5,'orbit'),
  chungchi:shot('崇基學院','Chung Chi College','崇基學院於 1951 年由香港基督教教會代表創辦，校訓是「止於至善」。',colleges,
    205,388,8,422,29,39,5,'out'),
  lake:shot('未圓湖','Lake Ad Excellentiam','從空中看，湖岸有好幾處彎角。「未圓」呼應崇基校訓，提醒人不斷求進。',landmarks,
    266,457,1,223,12,40,6,'orbit'),
  central:shot('中央校園','Central Campus','山腰的中央校園以百萬大道為軸。沿大道兩端望去，便能辨認大學圖書館和科學館。',landmarks,
    -50,57,8,590,14,29,5.5,'overhead'),
  mall:shot('百萬大道','University Mall','這條連接科學館與大學圖書館的步道又名林蔭大道，也是大學舉行畢業典禮的地方。',landmarks,
    -68,44,2,199,90,55,6,'in'),
  beacon:shot('仲門與烽火台','The Gate of Wisdom and the Beacon','圖書館前的銅雕叫「仲門」。四周的石台常有討論和辯論活動，因而有了「烽火台」的稱呼。',landmarks,
    -166,46,3,112,79,45,6,'orbit'),
  library:shot('大學圖書館','University Library','圖書館地庫的進學園設有小組研討室和多媒體工作站，同學可以在這裏一起做專題研習。','https://www.lib.cuhk.edu.hk/tc/libraries/ul/lg/',
    -197,46,11,184,107,55,5.5,'orbit'),
  united:shot('聯合書院','United College','1956 年，五所專上學院合併成立聯合書院。從這裏往東，便是同在山上的新亞書院。',colleges,
    -199,-142,8,375,35,44,5.5,'out'),
  newasia:shot('新亞書院','New Asia College','錢穆博士等學者於 1949 年創辦新亞書院，希望把中國傳統文化與現代學術結合。',colleges,
    198,-143,9,361,15,46,5.5,'in'),
  tower:shot('新亞書院水塔','New Asia College Water Tower','圓形廣場旁的水塔高 120 呎，從大埔道和海旁的高速公路也看得見。',asia,
    170,-85,19,161,39,54,5,'orbit'),
  harmony:shot('天人合一・合一亭','Pavilion of Harmony','從亭前眺望吐露港，近處的水池與遠方海天彷彿連成一片。',asia,
    306,-189,2,113,-145,36,6,'in'),
  morningside:shot('晨興書院','Morningside College','晨興書院毗鄰大學體育中心，俯瞰吐露港。住宿和共膳都是書院生活的一部分。',colleges,
    355,94,13,200,120,41,5,'orbit'),
  shho:shot('善衡書院','S.H. Ho College','善衡書院以「家」為核心理念，透過全宿共膳讓同學在課堂以外相聚。',colleges,
    324,178,16,276,131,37,5,'in'),
  lee:shot('和聲書院','Lee Woo Sing College','沿士林路依山而建的和聲書院，毗鄰聯合書院和伍宜孫書院。','https://www.ws.cuhk.edu.hk/zh-hant/campus-introduction/',
    -270,-272,12,270,53,46,5,'orbit'),
  wys:shot('伍宜孫書院','Wu Yee Sun College','書院以「博學篤行」為院訓，設有創意實驗室和如日坊，讓同學從實踐中學習。','https://wys.cuhk.edu.hk/about-us/about-master/?lang=zh',
    -449,-253,12,245,30,40,5.5,'in'),
  shaw:shot('逸夫書院','Shaw College','逸夫書院於 1986 年獲香港邵氏基金捐助成立。從這裏可以看清校園西側的山坡。',colleges,
    -570,-340,11,350,16,41,5,'out'),
  cwchu:shot('敬文書院','C.W. Chu College','敬文書院安排學生住宿和共膳，席間有時會邀請嘉賓或同學分享經歷。','https://cwchu.cuhk.edu.hk/tc/current-students/general-information-for-all-students/hostel/full-residence/',
    -53,-590,12,253,64,42,5,'orbit'),
  harbour:shot('吐露港遠景','Tolo Harbour','從海灣回望中大，鐵路沿岸延伸，校舍由山腳逐級向山脊展開。',landmarks,
    365,15,12,1520,79,53,6.5,'out'),
  gate:shot('大學正門','Main Entrance','大埔道入口的四根石柱正式名稱是「華表」。校門石闕上的校名由創校校長李卓敏博士題寫。',landmarks,
    -408,194,5,135,-53,47,6,'orbit'),
  benjamin:shot('范克廉樓','Benjamin Franklin Centre','范克廉樓設有學生活動室、會議室和展覽空間。參加學生活動時，可以先在本部找這座樓。','https://www.osa.cuhk.edu.hk/tc/campus-life/amenities/benjamin-franklin-centre/',
    -186,170,12,206,66,40,5.5,'in'),
};
export const routes = {
  campus:{name:'全校園導覽', subtitle:'從大學站上山，經九所書院回望吐露港', ids:[
    'station','yia','chungchi','lake','central','mall','library','united','newasia','harmony',
    'morningside','shho','lee','wys','shaw','cwchu','harbour']},
  colleges:{name:'九所書院',subtitle:'走訪各書院，認識住宿、共膳與書院生活',ids:[
    'chungchi','shho','morningside','newasia','united','lee','wys','shaw','cwchu']},
  landmarks:{name:'校園地標',subtitle:'由華表出發，細看未圓湖、仲門與合一亭',ids:[
    'gate','lake','mall','beacon','library','tower','harmony','harbour']},
  freshmen:{name:'新生入學路線',subtitle:'認識車站、上山通道、學生活動及研習空間',ids:[
    'station','yia','central','benjamin','mall','library']},
};
