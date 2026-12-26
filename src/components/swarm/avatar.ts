// The avatar as a grid of light, sampled from public/images/nitin-3.jpg and cropped to a circle.
// One character per dot: "." is empty.

export const SIZE = 48;

// Brightness from A (black) to / (white), in base64 order.
const TONES = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const LIGHT = [
  "...................vwxxxyyxxw...................",
  "................vwxyzzz000zzzyxw................",
  ".............tuvxyz01223332210zywvt.............",
  "............tuwxz012455666554210yxvu............",
  "..........stvwyz1235789+/++875320zxvus..........",
  ".........stuwyz12468/////////96420zxvts.........",
  "........rtuwyz12469///////+v9/+7420zxvts........",
  ".......rsuwxz02468///5zcOcYqb4/+7420ywusr.......",
  "......qstuwyz13589zxjLG..D.EGIz/9631zywusr......",
  ".....qrsuvxz0247++rL..........Lv98520zxvtsq.....",
  "....qrstvwyz1358+/Y............I49531zxwusrq....",
  "....rstuwxz02469/h..............zx6420ywvtsq....",
  "...rstuvxyz12469rD..............dW7420zxvusrq...",
  "..sstuvwxyz124696Q..............Df5420zxwutsrq..",
  "..stuuvxyz013569zE..............Li7421zywvusrq..",
  "..tuuvwxyz013569m...............Xr75310zxwutsr..",
  ".uuvvwxyzz023468Z..............DL375310zywvutsr.",
  ".tvvwxxyz0123467Z..............Ll864310zyxwvuts.",
  ".epwxxyzz0123457i..............Ty754310zzxwvuut.",
  "bceoxyyzz01234575C.............Q8754310zzyxwvuut",
  "bcdelxzz001234566I.............P76543100zyxxwvuu",
  "bceefisz012234567m.............P75543210zzyxxwvv",
  "cdeeefglx123345671.............S765432110zzyyxww",
  "cddeefghkx23445678X............c7654432110zzzyyx",
  "bddeefghikq25567788X..........Cz876544322100zzzy",
  "bcddefggijlq3567788wF.........V987655443221100zz",
  "bccdefggijklp367sZdOD.......DW598765554332211000",
  "abcccdddfhiklqlN............W+998876555443322111",
  "aaabbccdeePPJ...............e7999877665543332211",
  ".aaabbcddY..................Tlwtstnls5554433222.",
  ".ZaabbccdZ..................DRJGXihhgky54433332.",
  ".YZaabbcbb......................Iihggffksv03332.",
  "..ZYYYYXXXE.....................Deeffffffgjpz2..",
  "..UUUVVWWWI......................WYYeffffeffhh..",
  "..TTUUUUVVF......................SXXXddceeeefe..",
  "...TTTUUUL.......................PWWVWWWVWWVU...",
  "....SSTTP........................NVUUUVVUUUT....",
  "....RSSQC........................PUUTTUUTTTS....",
  ".....RRF.........................JTTSSSTSSS.....",
  "......L..........................CSSSRRSSR......",
  "..................................JRQQQQR.......",
  "...................................PQPPP........",
  "...................................JPPP.........",
  "...................................DOO..........",
  "................................................",
  "................................................",
  "................................................",
  "................................................",
];

// The photo's own colours, which the dots take on under the pointer.
const PALETTE = ["ffffff", "fffbf8", "fcfeff", "fff5ef", "f7fbff", "ffede3", "f3f8ff", "eef5ff", "e8f3ff", "e0f0ff", "d9ecff", "d0e7ff", "c7e2ff", "bbdcff", "aed8ff", "a2d6ff"];
const COLOR = [
  "...................a99999999a...................",
  "................aa9988888888899a................",
  ".............baa99887776667777889aa.............",
  "............baa9887766644446667889aa............",
  "..........bbaa9877664422222446677899ab..........",
  ".........cba998776442200000222466789aab.........",
  "........cbaa9876642200000003102466789aab........",
  ".......cbba987764220000673335102266789aab.......",
  "......ccba9887644213315..6.b55102467789abb......",
  ".....dcbba9876642035..........310266789aabc.....",
  "....dccbaa887642216............110466789abbc....",
  "....dccba987764214..............51466789aabc....",
  "...dccbaa98766422c..............532467899abbc...",
  "..dccbba9887664008..............550667889aabcc..",
  "..cccbaa988764420b..............5524677899abbc..",
  "..ccbaa9887664422...............5524677889aabb..",
  ".ccbba99887766427..............eb0246677899aabb.",
  ".cbba998877666406..............a70446777889aaab.",
  ".ecaa988877664426..............6002467777899aaa.",
  "feeb9988777664222e.............71024467788899aaa",
  "feedc987777644220a.............700244667788899aa",
  "feeedca77764442204.............60002466677888899",
  "feeedddb8664420010.............41110044666778888",
  "feeedddcb8422001116............13111002446677788",
  "feeedddccb9201113336..........e33331110002446667",
  "eeedddddccb911133333b.........033333111110024446",
  "eeedddddccbb91331217e.......a3555533331111100022",
  "eeeeeddddccbb739............35555555333333111111",
  "feeeeedddddcd...............15555555555333333311",
  ".feeeedddd..................ba12449a45555333333.",
  ".eeeeeddde..................ecccccccda355553333.",
  ".feeeeeddd......................dccdddda2135555.",
  "..eeeeeeeef.....................ecdddddddcb755..",
  "..fffffffee......................dddddddddddcb..",
  "..fffffffff......................deeeddddddddd..",
  "...fffffff.......................eeeeeeeeeeee...",
  "....fffff........................eeeeeeeeeff....",
  "....fffff........................eeeefeeffff....",
  ".....fff.........................eeffffffff.....",
  "......f..........................eefffffff......",
  "..................................fffffff.......",
  "...................................fffff........",
  "...................................efff.........",
  "...................................fff..........",
  "................................................",
  "................................................",
  "................................................",
  "................................................",
];

export type Rgb = [number, number, number];
export type Cell = { col: number; row: number; tone: number; color: Rgb };

const palette = PALETTE.map((hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb);

export const cells: Cell[] = LIGHT.flatMap((line, row) =>
  [...line].flatMap((char, col) =>
    char === "."
      ? []
      : [{ col, row, tone: TONES.indexOf(char) / 63, color: palette[parseInt(COLOR[row][col], 16)] }],
  ),
);
