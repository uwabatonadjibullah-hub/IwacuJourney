/**
 * The museum: every frame in the hall that opens when the visitor clicks it.
 * All words here are drafts for the owner to approve. Facts come from "History of Rwanda" (National Unity and
 * Reconciliation Commission, Kigali, 2016), in our own words, with the pages they rest on. A frame that uses
 * another source says so. Pictures and their licences are listed in public/CREDITS.md.
 */
export interface MuseumPicture {
  /** File name in public/museum, without the ending. */
  file: string
  /** What the picture really shows. */
  caption: string
  credit: string
}
export interface MuseumFrame {
  id: string
  title: string
  date?: string
  text: string[]
  source: string
  picture?: MuseumPicture
  /** Shown plainly, without movement. */
  quiet?: boolean
  placeholder: boolean
}

const book = (pages: string) => `Based on History of Rwanda, NURC, Kigali, 2016, pages ${pages}`

/** Pictures on the walls, in walking order. `after` is how many of the great frames come before it.
 * The ones after the sixth are the walk of one hundred days, in the order of the days. */
export const wallFrames: Array<MuseumFrame & { after: number }> = [
  {
    id: 'land', after: 0, title: 'A land of hills',
    text: [
      'Rwanda sits high in the heart of Africa. In the west runs the Congo Nile crest, a long ridge around 2,000 metres above the sea. In the north stand the volcanoes, where Karisimbi rises to about 4,500 metres.',
      'East of the crest lies a high plateau of hills, divided by green valleys with rich soil. Further east, the Akagera River winds through wide marshes.',
      'Cool air, good rain and fertile ground made these hills a place where people could farm, keep cattle and stay.',
    ],
    picture: { file: 'land', caption: 'The hills near Rubengera, in western Rwanda', credit: 'Photograph by Doltography, CC BY SA 4.0, Wikimedia Commons' },
    source: book('24 and 45'), placeholder: true,
  },
  {
    id: 'firstPeople', after: 0, title: 'The first people', date: 'Long before written history',
    text: [
      'People have lived here for a very long time. The first ancient stone axe was found at Kavumu in 1921 and 1922, and many more tools have come to light since.',
      'At Masangano, where two rivers meet, the ground held the bones of elephants, hippos, buffalo and otters, beside traces of the people who lived among them.',
      'Finely shaped stone tools of the kind called Lupemban, made some 40,000 years ago, have been found from central Rwanda to the Akagera.',
    ],
    picture: { file: 'firstPeople', caption: 'Shaped stone tools of the kinds found in Rwanda', credit: 'Drawing made for this museum' },
    source: book('24 to 35'), placeholder: true,
  },
  {
    id: 'ironAndClay', after: 0, title: 'Iron and clay', date: 'From the third century',
    text: [
      'Around Butare, in the south, people were smelting iron between the third and the seventh century. Archaeologists have uncovered fourteen of their furnaces, built with clay bricks.',
      'The same communities shaped pottery with fine grooves and a small dimple in the base. They grew millet and sorghum, and they kept cattle.',
      'A cow tooth found inside a furnace at Remera dates from about the year 220. The bond between Rwandans and their cows is very old.',
    ],
    picture: { file: 'ironAndClay', caption: 'A clay pot with grooves and a dimple, and a brick furnace for iron', credit: 'Drawing made for this museum' },
    source: book('41 to 45'), placeholder: true,
  },
  {
    id: 'beginnings', after: 0, title: 'Stories of the beginning',
    text: [
      'Rwandans have long told how it all began. Kigwa came down from heaven to Mubari, in the east, with his family and companions. They brought seeds, animals in pairs, fire, and the skills of the smith, the woodworker, the tanner and the hunter.',
      'Later came Gihanga, whose name means the one who creates. He is remembered as the founder, who received the first royal drum, brought neighbouring lands together and left them to his children.',
      'These are legends, not records. But they carry one clear thought: all Rwandans share the same ancestors.',
    ],
    picture: { file: 'beginnings', caption: 'Gihanga, as an artist imagines him', credit: 'Drawing by Idzubamithra, CC BY SA 4.0, Wikimedia Commons' },
    source: book('50 to 56'), placeholder: true,
  },
  {
    id: 'clans', after: 1, title: 'Clans shared by all',
    text: [
      'For centuries, Rwandans named themselves first by their clan. There were about eighteen clans, among them the Abanyiginya, the Abega, the Abasinga, the Abazigaba and the Abagesera.',
      'No clan belonged to one group alone. Hutu, Tutsi and Twa were found in the same clans. They spoke one language, shared one faith, served in the same armies and married one another.',
      'The hard dividing lines that came later were drawn in the colonial period.',
    ],
    picture: { file: 'clans', caption: 'Eighteen strands in one weave, for some eighteen clans', credit: 'Drawing made for this museum' },
    source: book('53 and 163'), placeholder: true,
  },
  {
    id: 'ruganzu', after: 1, title: 'Ruganzu Ndori restores the kingdom', date: 'Around the sixteenth century',
    text: [
      'The kingdom was once almost lost. King Ndahiro Cyamatare was killed in battle and the royal drum, Rwoga, was taken.',
      'Tradition tells how his son, Ruganzu Ndori, was raised in safety far away, then came home to win the kingdom back. He gave it a new royal drum, Karinga, a name that means proof of hope.',
      'He is still one of the most loved heroes of Rwandan storytelling. Across the country, people point to rocks and springs said to carry his footprints.',
    ],
    picture: { file: 'ruganzu', caption: 'The Ikirenge monument, on a site that carries the memory of King Ruganzu', credit: 'Photograph by Inezac, CC BY SA 4.0, Wikimedia Commons' },
    source: book('86 to 89 and 104'), placeholder: true,
  },
  {
    id: 'drums', after: 1, title: 'Drums and the royal code',
    text: [
      'The royal drum was more than an instrument. It stood for the kingdom itself, and whoever held it held the right to rule.',
      'Around it lived the abiru, the guardians of the royal code. They made and played the great drums, and they learned by heart the secret paths of the kingship: how a king is chosen, enthroned and mourned.',
      'The office passed from father to son. In this way a kingdom without writing kept its law in memory.',
    ],
    picture: { file: 'drums', caption: 'The family of Rwandan drums', credit: 'Photograph by Rogerirakoze, CC BY SA 4.0, Wikimedia Commons' },
    source: book('99 to 104'), placeholder: true,
  },
  {
    id: 'spokenWord', after: 2, title: 'Keepers of the spoken word',
    text: [
      'Before writing, Rwanda kept its history in the voice. There were royal genealogies, heroic poems, tales, songs and long poems of praise for the king, for warriors and for cows.',
      'A woman, Nyirarumaga, is remembered as the first great poet. At the court of Ruganzu Ndori she gave poetry a new and longer form, so that whole reigns could be told in verse.',
      'Often the words travelled with the inanga, a wooden zither played softly in the evening.',
    ],
    picture: { file: 'spokenWord', caption: 'The inanga, played at a wedding in Kigali', credit: 'Photograph by Shabanmasengesho, CC BY SA 4.0, Wikimedia Commons' },
    source: book('8 to 12, 141 and 149'), placeholder: true,
  },
  {
    id: 'intore', after: 2, title: 'Intore, the chosen ones',
    text: [
      'When a new king was enthroned, he gathered young men at court and formed a new company. They were called intore, the chosen ones.',
      'Their school was the itorero. There they learned to run, to jump and to defend the country. They also learned to dance, to speak well, to make poems, and to be patient, generous and brave.',
      'The great dance of the intore comes from this school. The dancers in this photograph were performing at the court in Nyanza in 1928.',
    ],
    picture: { file: 'intore', caption: 'Dancers of King Musinga at Nyanza, 1928', credit: 'Photograph by Major R. Høier, National Museum of Denmark, no known copyright restrictions, Wikimedia Commons' },
    source: book('111, 112 and 142'), placeholder: true,
  },
  {
    id: 'crafts', after: 2, title: 'Hands that made everything',
    text: [
      'Smiths forged hoes, spears and knives. Woodworkers carved milk vessels, stools and drums. Potters, many of them Batwa, shaped jars for water and beer. Weavers made mats and the fine baskets still admired today.',
      'People carried these goods to some forty national markets, and to larger ones shared with neighbouring peoples.',
      'There were no coins. Hoes, bracelets and cattle could serve as payment, and gifts turned trading partners into friends.',
    ],
    picture: { file: 'crafts', caption: 'Weaving baskets, among finished baskets and calabashes', credit: 'Photograph by UWIMPUHWE Va, CC BY SA 4.0, Wikimedia Commons' },
    source: book('132 and 133'), placeholder: true,
  },
  {
    id: 'umuganura', after: 2, title: 'Umuganura, the feast of first fruits',
    text: [
      'Each year, before anyone tasted the new harvest, the first fruits were brought to the king. Sorghum, millet, pumpkin and isogi, a green vegetable, came from Bumbogo, whose people had the honour of preparing the feast.',
      'Umuganura gave thanks for the year that had passed and asked for a good one to come. It was one of the most important ceremonies of the kingdom.',
      'In 1925 the colonial administration put an end to the ceremony at court. Today Rwanda celebrates Umuganura again, every August.',
    ],
    picture: { file: 'umuganura', caption: 'Sharing a drink from one pot at Umuganura', credit: 'Photograph by Davyimage, CC BY SA 4.0, Wikimedia Commons' },
    source: `${book('80 and 243')}. The modern feast is added from general knowledge`, placeholder: true,
  },
  {
    id: 'inyambo', after: 3, title: 'Inyambo, the royal cows',
    text: [
      'Cattle were wealth, friendship and beauty. A cow could seal a marriage, repay a kindness or join two families for life.',
      'The most beautiful were the inyambo, with their great pale horns. They were kept in herds that carried names, just as the companies of the army did. Poets composed verses for them, and herders sang to them.',
      'You can still meet inyambo today, walking behind the rebuilt royal house in Nyanza.',
    ],
    picture: { file: 'inyambo', caption: 'A long horned cow and its herder', credit: 'Photograph by Wood Wildlife Photography, CC BY SA 4.0, Wikimedia Commons' },
    source: `${book('111')}. The herd in Nyanza today is added from general knowledge`, placeholder: true,
  },
  {
    id: 'arrival', after: 3, title: 'Strangers at the court', date: '1894',
    text: [
      'In Europe, in the 1880s, powers that had never seen Rwanda drew it into their maps of Africa. The first outsiders to come near were not allowed to enter.',
      'In May 1894 a German officer, Count von Götzen, crossed the country with a large armed party. King Kigeli IV Rwabugiri received him at Kageyo. The king did not know that Germany already counted Rwanda as its own.',
      'Rwabugiri died the following year. In 1897 Rwanda was placed under German protection.',
    ],
    picture: { file: 'arrival', caption: 'The map of Count von Götzen’s journey, printed in 1895', credit: 'From the book by G. A. von Götzen, public domain, Digital Public Library of America, Wikimedia Commons' },
    source: book('162, 167 and 182'), placeholder: true,
  },
  {
    id: 'musinga', after: 3, title: 'King Musinga and his court', date: '1896 to 1931',
    text: [
      'Yuhi V Musinga became king as a boy, after a violent struggle for the throne at Rucunshu in 1896. His mother, Kanjogera, ruled beside him.',
      'The court had always moved from hill to hill. Under Musinga it settled at Nyanza.',
      'First Germany, then Belgium, took away his powers one by one. He refused to give up the old religion or to be baptised. In November 1931 the Belgian authorities removed him and sent him into exile. He never returned to his throne.',
    ],
    picture: { file: 'musinga', caption: 'King Musinga with his mother Kanjogera and members of the royal family, around 1917', credit: 'Photographer unknown, public domain, Wikimedia Commons' },
    source: book('107, 241 to 243 and 249'), placeholder: true,
  },
  {
    id: 'missions', after: 4, title: 'Missions and a new town', date: '1900 to 1908',
    text: [
      'In February 1900 Catholic missionaries, the White Fathers, reached Rwanda and opened their first mission at Save. Protestant missions followed. They built churches, schools and clinics, and they also served the colonial order.',
      'Richard Kandt, a doctor and explorer, was named German Resident. He chose a hill called Nyarugenge, in the middle of the country, for his office.',
      'It opened in 1908. The small post that grew around it was Kigali, the capital of today.',
    ],
    picture: { file: 'missions', caption: 'The church at Save today, where the first Catholic mission was opened', credit: 'Photograph by IGANZE, CC BY SA 4.0, Wikimedia Commons' },
    source: book('187 and 202'), placeholder: true,
  },
  {
    id: 'identityCards', after: 4, title: 'A nation divided on paper', date: 'The 1930s',
    text: [
      'Colonial officials and missionaries brought with them false ideas of race. They claimed that some Rwandans were born to rule and others to serve, and gave schooling and posts by that rule.',
      'In the 1930s every adult received an identity card that carried one word: Hutu, Tutsi or Twa. What had once been a way of living, that could change, was now fixed at birth.',
      'The card stayed in use for some sixty years. In 1994 it was used to choose who would die. After the Genocide against the Tutsi, the word was removed.',
    ],
    picture: { file: 'identityCards', caption: 'What the card reduced a person to. This is not a real card', credit: 'Drawing made for this museum' },
    source: book('239, 240, 584 and 585'), placeholder: true,
  },
  {
    id: 'rudahigwa', after: 4, title: 'King Rudahigwa', date: '1931 to 1959',
    text: [
      'Mutara III Rudahigwa was placed on the throne in 1931, when his father was removed. Over the years he became a voice for reform.',
      'In 1954 he brought an end to ubuhake, the old system that tied a man to a patron through the loan of cattle. He wanted schools for young Rwandans, and he wanted the country to govern itself.',
      'He died suddenly in Bujumbura on 25 July 1959. Many Rwandans never believed that his death was natural. It left the country without its strongest voice.',
    ],
    picture: { file: 'rudahigwa', caption: 'A royal diadem of beads and fur, first worn by his grandfather Rwabugiri', credit: 'Photograph by Daderot, CC0, Wikimedia Commons' },
    source: book('319, 383 and 384'), placeholder: true,
  },
  {
    id: 'exile1959', after: 4, title: 'The first refugees', date: 'November 1959',
    text: [
      'In November 1959 violence broke out. Tutsi families were attacked, their homes were burned and people were killed. The Belgian administration did not protect them, and removed many of their leaders.',
      'People ran to churches, to schools, and then across the borders. By 1962 about 150,000 had gone, to Uganda, Burundi, Tanzania and Congo.',
      'Most believed they would be home in a few weeks. Many waited more than thirty years.',
    ],
    picture: { file: 'exile1959', caption: 'Families on the road', credit: 'Drawing made for this museum' },
    source: book('391 to 394 and 457'), placeholder: true,
  },
  {
    id: 'exclusion', after: 5, title: 'Years of exclusion', date: '1962 to 1990',
    text: [
      'Independence did not bring equality. In December 1963 and in the months after, thousands of Tutsi were killed. In 1973 Tutsi pupils, teachers and workers were driven from their schools and their jobs.',
      'Under the Second Republic, a system of quotas decided who could study and who could be hired, by group and by region, not by talent.',
      'Those who planned these crimes were not punished. That silence taught a terrible lesson: that a part of the nation could be attacked, and no one would answer for it.',
    ],
    picture: { file: 'exclusion', caption: 'One bench stays empty', credit: 'Drawing made for this museum' },
    source: book('420, 440, 447 and 587'), placeholder: true,
  },
  {
    id: 'longing', after: 5, title: 'The longing for home', date: '1979 to 1993',
    text: [
      'In exile, families taught their children the language, the songs and the dances of a country they had never seen. The way back stayed almost closed. In 1983, when 60,000 refugees were pushed out of Uganda, Rwanda accepted only 1,026.',
      'In 1987 they founded the Rwandan Patriotic Front. On 1 October 1990 its fighters crossed the border from Uganda, and a war began.',
      'In August 1993 a peace agreement was signed in Arusha. It promised shared government and the right to come home. Extremists set out to destroy it.',
    ],
    picture: { file: 'longing', caption: 'Visitors at Kagitumba, on the border with Uganda, where the return began', credit: 'Photograph by Happy Gentille, CC0, Wikimedia Commons' },
    source: book('459 to 464 and 473'), placeholder: true,
  },
  {
    id: 'warnings', after: 5, title: 'The warnings', date: '1990 to 1994',
    text: [
      'Genocide does not begin with killing. It begins with words. Newspapers and a radio station taught people to hate and fear their Tutsi neighbours. Lists were written. Militias were trained.',
      'Between 1990 and 1993 Tutsi were murdered in several parts of the country, and few were punished for it.',
      'United Nations peacekeepers were in Rwanda. Their commander asked for more soldiers and the right to act. When the killing began, their number was cut instead.',
    ],
    picture: { file: 'warnings', caption: 'A radio, once trusted in every home', credit: 'Drawing made for this museum' },
    source: book('483, 500, 512 and 533'), placeholder: true,
  },
  {
    id: 'nightSix', after: 6, title: 'The night of 6 April', date: '6 April 1994', quiet: true,
    text: [
      'In the evening of 6 April 1994, the plane carrying the presidents of Rwanda and Burundi was shot down near the airport of Kigali.',
      'That same night, from about nine o’clock, soldiers of the presidential guard surrounded whole neighbourhoods. They began to kill Tutsi families, and leaders who opposed them.',
      'The attack on the plane was not the cause. It was used as a pretext. The plan, the lists of names and the weapons had been prepared long before.',
    ],
    picture: { file: 'nightSix', caption: 'Kigali at night, photographed in 2020', credit: 'Photograph by Tom Corser, CC BY SA 3.0, Wikimedia Commons' },
    source: book('509 to 514 and 524'), placeholder: true,
  },
  {
    id: 'aprilSeven', after: 6, title: 'The first day', date: '7 April 1994', quiet: true,
    text: [
      'In the first hours of 7 April, leaders who stood in the way of the killers were murdered, many of them with their families. Prime Minister Agathe Uwilingiyimana was one of them.',
      'Ten Belgian peacekeepers, sent to protect her, were taken to this camp in Kigali and killed.',
      'By the middle of the morning the killing had reached other regions. A radio station read out the names of people to be hunted.',
    ],
    picture: { file: 'aprilSeven', caption: 'The wall at Camp Kigali where ten Belgian peacekeepers died. It is now a memorial', credit: 'Photograph by Yakov Fedorov, CC BY SA 4.0, Wikimedia Commons' },
    source: `${book('509, 515, 525 and 526')}. The place where the peacekeepers died is added from general knowledge`, placeholder: true,
  },
  {
    id: 'firstWeek', after: 6, title: 'The first week', date: '8 to 11 April 1994', quiet: true,
    text: [
      'On 8 and 9 April a new government took power. All its ministers came from groups that supported the genocide.',
      'Barriers closed the roads. At each one, people had to show the identity card that named them Hutu, Tutsi or Twa. For a Tutsi, that one word meant death.',
      'On 9 April the Rwandan Patriotic Front proposed that its soldiers, the army and the United Nations act together to stop the killing, with 300 men each. The army refused.',
    ],
    picture: { file: 'firstWeek', caption: 'Kigali on a map printed in 1994', credit: 'United States Defense Mapping Agency, public domain, Wikimedia Commons' },
    source: book('516, 518, 525 and 554'), placeholder: true,
  },
  {
    id: 'refuge', after: 6, title: 'Places of refuge', date: '12 April to 1 May 1994', quiet: true,
    text: [
      'Families ran to places that had always been safe: churches, schools, health centres, stadiums. Officials told them to gather there, and promised to protect them.',
      'It was a trap. From the middle of April these places were surrounded and attacked. Ntarama, Nyamata, Nyarubuye, Kibeho, Nyange, Murambi: Rwanda will not forget these names.',
      'Many of them are memorials today. People come to be silent, and to remember who was there.',
    ],
    picture: { file: 'refuge', caption: 'The memorial and the church at Nyarubuye, in the east', credit: 'Photograph by J. Nicolas K. Y., CC BY 4.0, Wikimedia Commons' },
    source: book('523 and 526 to 528'), placeholder: true,
  },
  {
    id: 'butare', after: 6, title: 'The governor who said no', date: '16 to 26 April 1994', quiet: true,
    text: [
      'For ten days one province held out. Jean Baptiste Habyalimana, the governor of Butare, kept his people safe while the killing spread all around them.',
      'On 16 April he was removed from his post. He was later killed.',
      'Soldiers of the presidential guard were sent to Butare. In the single week from 19 to 26 April, the province lost more than 150,000 Tutsi.',
    ],
    picture: { file: 'butare', caption: 'The memorial at Murambi, in the south', credit: 'Photograph by Score Beethoven, CC BY SA 4.0, Wikimedia Commons' },
    source: `${book('517')}. The death of the governor is added from general knowledge`, placeholder: true,
  },
  {
    id: 'worldLeaves', after: 6, title: 'The world turns away', date: '21 April 1994', quiet: true,
    text: [
      'When it began, 2,534 United Nations peacekeepers were in Rwanda. Their commander asked for more soldiers, and for the right to stop the killing.',
      'On 21 April the Security Council decided the opposite. Most of the peacekeepers were withdrawn, and only 270 were to remain.',
      'Abroad, people spoke of chaos and of civil war. They avoided the true word, genocide, because that word would have asked them to act.',
    ],
    picture: { file: 'worldLeaves', caption: 'Ten stone pillars at Camp Kigali, one for each Belgian peacekeeper killed on 7 April 1994', credit: 'Photograph by Jim Joel, CC BY SA 4.0, Wikimedia Commons' },
    source: book('530 to 533'), placeholder: true,
  },
  {
    id: 'bisesero', after: 6, title: 'The hills of Bisesero', date: '13 May 1994', quiet: true,
    text: [
      'On the hills of Bisesero, above Lake Kivu, Tutsi families gathered and refused to give up their lives without a fight. Survivors called it a war of stones against bullets.',
      'They organised themselves and held on for weeks. On 13 May, soldiers and militias came in buses and trucks for one great attack. Of about 50,000 people, some 1,000 survived.',
      'Today a memorial climbs the hill. It honours those who died, and the courage of those who resisted.',
    ],
    picture: { file: 'bisesero', caption: 'The memorial at Bisesero', credit: 'Photograph by John Crane, CC BY 2.0, Wikimedia Commons' },
    source: book('527 to 529'), placeholder: true,
  },
  {
    id: 'rescuers', after: 6, title: 'Those who refused to hate', date: 'April to July 1994', quiet: true,
    text: [
      'Even then, some people chose to protect others. Neighbours, friends and strangers hid Tutsi and helped them to escape.',
      'They knew the danger. The radio called them traitors, and some were killed for what they did.',
      'They were fewer than they should have been. But they proved that there was a choice. Rwanda honours them as abarinzi b\u2019igihango, the guardians of the bond.',
    ],
    picture: { file: 'rescuers', caption: 'A door left open', credit: 'Drawing made for this museum' },
    source: `${book('530')}. The honour is added from general knowledge`, placeholder: true,
  },
  {
    id: 'advance', after: 6, title: 'The parliament under fire', date: 'April to June 1994', quiet: true,
    text: [
      'When its proposal was refused and the peacekeepers were cut back, the Rwandan Patriotic Front moved forward alone, from the east, from the west and through the centre.',
      'One of its battalions had been staying at the parliament in Kigali under the peace agreement, and was cut off there. Three days after the fighting began again, other units reached it. The walls still carry the marks.',
      'As they advanced, its soldiers found survivors in hiding, many of them badly hurt. Tens of thousands of Tutsi were saved.',
    ],
    picture: { file: 'advance', caption: 'The parliament of Rwanda in 2019. The marks of 1994 were kept', credit: 'Photograph by Jim Joel, CC BY SA 4.0, Wikimedia Commons' },
    source: book('554 to 556'), placeholder: true,
  },
  {
    id: 'june', after: 6, title: 'Help that came late', date: '22 June 1994', quiet: true,
    text: [
      'By June the word genocide was at last spoken at the United Nations. More than two months had passed.',
      'On 22 June the Security Council allowed France to send soldiers to Rwanda. The zone they controlled in the south west saved some Tutsi who were still alive there.',
      'Through the same zone, many of those responsible for the genocide escaped to Zaire. The book this museum rests on judges the mission severely.',
    ],
    picture: { file: 'june', caption: 'A French soldier and children at an airport used to help Rwandan refugees, 14 August 1994', credit: 'Photograph by Andy Dunaway, United States Department of Defense, public domain, Wikimedia Commons' },
    source: book('533 to 535 and 557'), placeholder: true,
  },
  {
    id: 'julyFour', after: 6, title: 'Kigali is free', date: '4 July 1994', quiet: true,
    text: [
      'On 2 July 1994 the soldiers of the Rwandan Patriotic Front reached Butare. On 4 July they took Kigali.',
      'In the days that followed, the government that had led the killing fled across the border to Zaire. The genocide was over.',
      'It was not the world that stopped it. Every year, on 4 July, Rwanda celebrates its Liberation Day.',
    ],
    picture: { file: 'julyFour', caption: 'What remains of an armoured vehicle used by the Rwandan Patriotic Front', credit: 'Photograph by Jacques Niyigena, CC BY SA 4.0, Wikimedia Commons' },
    source: `${book('517, 518, 534, 535 and 556')}. Liberation Day is added from general knowledge`, placeholder: true,
  },
  {
    id: 'afterwards', after: 6, title: 'What was left', date: 'July 1994', quiet: true,
    text: [
      'More than one million people had been murdered. Survivors came out of marshes, forests and hidden rooms to look for their families. Many found no one.',
      'Thousands of children were alone. The Red Cross wrote down who they were and where they had been found, box after box, to help them back to someone who knew them.',
      'More than two million people had left the country, taken along by those who had lost the war. Rwanda had to begin again.',
    ],
    picture: { file: 'afterwards', caption: 'Boxes of records about children separated from their families in 1994, in the archives of the Red Cross in Geneva', credit: 'Photograph by Roman Deckert, CC BY SA 4.0, Wikimedia Commons' },
    source: `${book('518 and 535')}. The story of the children is added from general knowledge`, placeholder: true,
  },
  {
    id: 'remember', after: 6, title: 'Kwibuka, to remember', date: 'Every April', quiet: true,
    text: [
      'Every year from 7 April, Rwanda stops to remember. A flame is lit in Kigali, and for one hundred days people gather to say the names of those they lost and to listen to those who survived.',
      'More than 250,000 victims rest at the Kigali Genocide Memorial in Gisozi.',
      'In 2023 the memorials of Nyamata, Murambi, Gisozi and Bisesero were placed on the World Heritage List, so that the whole world keeps this memory.',
    ],
    picture: { file: 'remember', caption: 'The gardens of the Kigali Genocide Memorial', credit: 'Photograph by Adam Jones, CC BY SA 3.0, Wikimedia Commons' },
    source: 'Based on public information from the Kigali Genocide Memorial and UNESCO', placeholder: true,
  },
  {
    id: 'gacaca', after: 7, title: 'Gacaca, justice on the grass', date: '2002 to 2012',
    text: [
      'After the Genocide against the Tutsi, around 120,000 people were waiting in prison. Ordinary courts would have needed generations to judge them.',
      'Rwanda turned to an old custom. Gacaca is the grass where elders once sat to settle quarrels. Around 260,000 citizens, chosen for their honesty, became judges in thousands of local courts.',
      'It was painful, and it was not perfect. But many families learned the truth at last, and many people confessed and asked forgiveness.',
    ],
    picture: { file: 'gacaca', caption: 'A gacaca hearing under the trees, 2006', credit: 'Photograph by Scott Chacon, CC BY 2.0, Wikimedia Commons' },
    source: `${book('587 to 591')}. The closing year is added from general knowledge`, placeholder: true,
  },
  {
    id: 'homecoming', after: 7, title: 'Coming home, back to school', date: 'From 1994',
    text: [
      'On 19 September 1994, only two months after the Genocide against the Tutsi was stopped, primary schools opened again. Many had no roof, no books and few teachers left. The children came.',
      'The word on the identity card disappeared, and so did the quotas. From now on, places were given on merit.',
      'More than three million Rwandans came home in the years that followed, some from a few years of flight, some from thirty five years of exile.',
    ],
    picture: { file: 'homecoming', caption: 'Pupils in a Rwandan secondary school, 2005', credit: 'Photograph by Colleen Taugher, CC BY 2.0, Wikimedia Commons' },
    source: book('585, 632, 656 and 657'), placeholder: true,
  },
  {
    id: 'women', after: 7, title: 'Women who lead', date: '2003',
    text: [
      'In 1994 many women were left to raise children alone, often the children of others too. They built houses, ran farms, led villages and rebuilt trust.',
      'The Constitution of 2003 promised them at least thirty percent of the places where decisions are made.',
      'In the elections that year, women won 48.8 percent of the seats in the Chamber of Deputies. No other parliament in the world had so many. Rwanda has kept leading the world ever since.',
    ],
    picture: { file: 'women', caption: 'Angelina Muganza, Minister Nyirasafari, Nadine Niyitegeka and Redempta Batete in Kigali', credit: 'Photograph by Inclusive Security, CC BY 2.0, Wikimedia Commons' },
    source: book('603 and 673'), placeholder: true,
  },
]

/** What opens at the eight great frames, by frame id. */
export const windowStories: Record<string, Omit<MuseumFrame, 'id' | 'title' | 'date'>> = {
  frame01: {
    text: [
      'It began small. At Gasabo, near Lake Muhazi, the Abanyiginya kings ruled one little kingdom among many. Each hill country around them had a king of its own.',
      'One of the first whose story is told as history is Ruganzu Bwimba. When exactly he lived is still debated, but many place him in the fourteenth century.',
      'Over the generations, by marriage, alliance and war, the kings of Gasabo brought more than fifty small kingdoms together. The country they made is Rwanda.',
    ],
    picture: { file: 'frame01', caption: 'Morning mist between the hills of Rwanda', credit: 'Photograph by Joachim Huber, CC BY SA 2.0, Wikimedia Commons' },
    source: book('73 and 161'), placeholder: true,
  },
  frame02: {
    text: [
      'The ingoro was the home of the king, and the heart of the country. It was woven from wood, reeds and grass, with high fences around its courtyards.',
      'The king never ruled alone. Beside him stood the queen mother, who shared his power. Around them lived chiefs, guardians of the royal code, poets, drummers, dancers, craftsmen and herders.',
      'The court did not stay in one place. It travelled from residence to residence, so that every region met its king.',
    ],
    picture: { file: 'frame02', caption: 'The royal house, rebuilt at Nyanza', credit: 'Photograph by Amakuru, CC BY SA 3.0, Wikimedia Commons' },
    source: book('96 to 101'), placeholder: true,
  },
  frame03: {
    text: [
      'Kigeli IV Rwabugiri was the great warrior king of the nineteenth century. He kept residences in every region and was always on the move, with strong companies trained for war.',
      'Under him Rwanda reached its widest extent, as far as Ijwi Island in Lake Kivu. He kept slave traders out of the country. He could also be hard on those who opposed him.',
      'He died in 1895. He was the last king to rule a fully independent Rwanda.',
    ],
    picture: { file: 'frame03', caption: 'Kigeli IV Rwabugiri, in his headdress of beads and fur', credit: 'Artist unknown, public domain, Wikimedia Commons' },
    source: book('96, 97 and 162'), placeholder: true,
  },
  frame04: {
    text: [
      'Germany claimed Rwanda from 1897. During the First World War, in 1916, Belgium took its place. Borders were drawn in Europe, and land and people were cut away from the kingdom.',
      'At first the new rulers worked through the king. Step by step they took his powers, ended old ceremonies and chose the chiefs themselves.',
      'Forced labour and new taxes weighed on families, and many left to find work abroad. Worst of all, a nation that had lived as one was taught to see itself as separate races.',
    ],
    picture: { file: 'frame04', caption: 'Colonel Molitor rides into Kigali with Belgian troops, 1916', credit: 'Belgian army photographs, public domain, Wikimedia Commons' },
    source: book('182 to 185, 239 to 243 and 319'), placeholder: true,
  },
  frame05: {
    text: [
      'On 1 July 1962 the Belgian flag came down. Rwanda became a free and sovereign state, with a flag, a government and a parliament of its own.',
      'It was a day of great hope. But it was not a day for everyone. The monarchy had been abolished the year before, King Kigeli V was in exile, and tens of thousands of Tutsi families had already fled.',
      'The colonial rulers left. The idea they had planted, that Rwandans were not one people, stayed.',
    ],
    picture: { file: 'frame05', caption: 'President Grégoire Kayibanda, second from the left, visits President John F. Kennedy in Washington, September 1962', credit: 'Photograph by Abbie Rowe, White House, public domain, Wikimedia Commons' },
    source: book('399, 405 and 406'), placeholder: true,
  },
  frame06: {
    text: [
      'From 7 April 1994, for about one hundred days, Tutsi were hunted and killed across Rwanda, because they were Tutsi. More than one million people were murdered. Hutu who stood against the killing were murdered too.',
      'It was not sudden anger. It was planned, organised and ordered by those in power. The world knew, and did not stop it.',
      'The Rwandan Patriotic Front ended the genocide in July 1994.',
      'Ahead, one hundred small lights stand along the walls, one for each day. The pictures between them follow the days in order. We remember them. Never again.',
    ],
    source: book('503, 518, 533 and 556'), quiet: true, placeholder: true,
  },
  frame07: {
    text: [
      'In July 1994 a Government of National Unity took office in a country that had lost almost everything.',
      'It made a choice: every person would be simply a Rwandan, with the same rights. The ethnic label was taken off the identity card.',
      'In March 1999 the National Unity and Reconciliation Commission was created. It listened to people in every part of the country, and brought them together to talk about the past and the future. This museum rests on the history that Commission published.',
    ],
    picture: { file: 'frame07', caption: 'Umuganda: on the last Saturday of the month, neighbours work together for their community', credit: 'Photograph by Masako Kato, CC BY SA 4.0, Wikimedia Commons' },
    source: book('571, 584 to 586'), placeholder: true,
  },
  frame08: {
    text: [
      'At the end of the 1990s, Rwandans met at Urugwiro to ask one question: what country do we want to become?',
      'The answer was called Vision 2020. It put its trust in people, in schools and health, in good government, in trade and in technology.',
      'The frame in front of you has no picture inside it, because this part of the story is still being made. Step through, and see Kigali today.',
    ],
    source: book('637 and 638'), placeholder: true,
  },
}
