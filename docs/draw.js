/* Articulated sword and two armour layers in the original 1672 × 941 field.
   All poses are sampled at the presentation time, including subframes. */
(() => {
  "use strict";
  const {PI,sin,cos,hypot,atan2,min,max,abs} = Math;
  const W=1672, H=941;
  const clamp=x=>max(0,min(1,x));
  const ramp=(a,b,t)=>clamp((t-a)/(b-a));
  const mix=(a,b,u)=>a+u*(b-a);
  const ease=(a,b,t)=>{ const u=ramp(a,b,t); return u*u*(3-2*u); };
  const pulse=(a,b,c,d,t)=>ease(a,b,t)*(1-ease(c,d,t));

  // Scene time, exposure, then the guard and the mouth of the scabbard.
  // After clearance the second point follows the tip or the frame edge.
  // On the reverse, register the whole painting to the contact line.
  const strike=[.932,"strikeLong",1261,376,53,925];
  const reverse=ms=>1.014+(ms-1785)/3200;
  const sheet=[
    [-.480,"openRefined"],[-.278,"gripA"],[-.202,"gripB"],[-.112,"ready"],
    [ .122,"earlyA",    831,699, 695,725],
    [ .203,"halfA",     934,675, 708,723],
    [ .269,"lateA",    1055,621, 706,716],
    [ .327,"armGoal",  1136,565, 672,698],
    [ .380,"release",  1138,545, 563,718],
    [ .427,"earlyB",   1199,528, 531,727],
    [ .474,"halfB",    1259,478, 452,745],
    [ .528,"exitPose", 1340,416, 358,744],
    [ .580,"windLift", 1307,399, 302,721],
    [ .627,"windMid",  1286,291, 204,482],
    [ .667,"windNear", 1246,267, 112,277],
    [ .709,"windMax",  1207,185, 133,  3],
    [ .757,"visor"],
    [ .801,"windDeep",1198,116,263,-450],
    [ .848,"windStrike",1203,231,120,-152],
    [ .880,"strikeLevel",1223,273,29,278],
    [ .908,"strikeStart",1264,315,27,582],
    strike,
    [ .992,"ink",       1261,376,53,925],
    // Whole-painting fallback only. Start/end guard x and camera zoom.
    [reverse(1793),"inkDrive", 996,517,17,941,1000,974,1.087],
    [reverse(1827),"inkCross", 679,639, 0,910, 653,627,1.124],
    [reverse(1861),"inkFollow",360,753, 0,917, 343,334,1.133]
  ];


  // Each contour follows a physical joint or an occluding edge of the
  // armour. Sword and scabbard have separate
  // pivots and a depth test at the throat until the point clears the lip.
  function contour(svg) {
    const p=svg.match(/-?\d+/g).map(Number);
    let x=W,y=H,r=0,b=0;
    for(let i=0;i<p.length;i+=2) {
      x=min(x,p[i]); y=min(y,p[i+1]); r=max(r,p[i]); b=max(b,p[i+1]);
    }
    return {svg,x,y,w:min(W,r)-x,h:min(H,b)-y};
  }
  const openHandle=contour("M761 687 L1026 659 1057 637 1104 668 1067 717 1026 698 761 731Z");
  const steel=contour("M358 745 Q395 721 506 681 L1278 421 Q1324 396 1255 337 Q1220 317 1210 283 C1249 321 1287 298 1324 352 Q1349 381 1377 361 L1366 389 1391 391 1395 439 1410 452 Q1369 452 1366 508 C1354 555 1311 547 1307 611 C1285 542 1350 505 1310 457 L1110 525 910 586 610 680 510 708 Q391 744 358 745Z");
  const contact=contour("M52 926 Q85 900 193 846 L655 627 905 515 1183 396 Q1245 364 1180 321 Q1147 300 1111 306 Q1174 269 1241 322 Q1256 336 1271 331 L1273 342 1307 347 1299 418 Q1306 489 1233 542 Q1303 454 1227 423 L1005 519 805 606 455 757 192 871 Q90 922 52 926Z");
  const upper=contour("M1138 494 Q1250 403 1398 451 Q1472 560 1411 638 Q1276 662 1152 574Z");
  const shoulder=contour("M1070 448 Q1088 333 1188 336 Q1293 332 1374 516 Q1243 474 1101 525Z");
  const train=contour("M0 281 C104 320 76 192 215 170 C284 157 310 173 338 175 C439 177 451 204 520 239 Q558 246 624 311 L618 369 Q509 369 370 504 Q261 549 200 576 L0 710 0 481 C46 516 107 480 139 400 Q196 311 316 309 Q360 305 416 323 Q303 276 160 325 Q53 360 0 337Z");
  const hem=contour("M0 479 C77 448 91 415 174 414 C240 414 306 455 351 439 Q398 431 428 432 L372 504 263 537 0 575Z");
  // The glove and hilt share a pose after contact. Open palms pivot at
  // the wrist. Closed fists register at the guard and pommel.
  const gauntlets=[
    [1002,564,1002,564,"M819 646 C823 609 860 554 882 543 Q1015 490 1110 492 C1180 461 1207 592 1103 578 C1063 595 1040 664 1018 658 Q1009 653 1059 565 Q1015 573 983 647 C938 711 957 609 1007 559 Q963 558 920 646 C876 696 863 640 935 559 Q892 569 855 628 Q835 656 819 646Z"],
    [954,635,954,635,"M815 620 Q857 564 1014 564 Q1043 546 1073 558 C1114 571 1112 655 1085 657 C1071 641 1032 621 1002 649 C994 652 988 639 981 635 L969 642 Q942 662 912 647 Q894 649 886 653 Q867 647 857 638 Q846 626 836 631 Q825 626 815 620Z"],
    [741,703,1076,668,"M785 673 Q787 620 871 613 Q976 569 1022 635 Q1007 647 1005 694 Q1001 738 983 738 Q977 740 963 732 Q949 730 938 750 Q924 762 911 750 Q894 738 884 757 Q864 780 852 758 Q836 745 831 750 Q792 763 785 673Z"],
    [742,704,1076,640,"M771 684 L787 660 Q792 611 839 607 Q852 588 948 596 Q972 600 984 642 L1033 629 1065 605 1124 632 1081 679 1032 672 981 691 Q969 744 925 748 Q901 767 862 766 C856 779 819 790 811 764 L793 723 774 727Z"],
    [830,699,1169,637,"M855 672 L875 659 Q876 612 912 606 Q958 578 1017 593 Q1050 590 1065 636 L1124 623 1161 599 1223 625 1178 679 1127 662 1064 679 Q1041 736 976 748 Q946 785 922 779 L893 752 884 718 865 721Z"],
    [935,675,1252,605,"M963 648 L971 627 Q979 596 999 590 Q1086 554 1128 578 Q1147 584 1151 613 L1209 599 1244 570 1307 594 1260 644 1211 628 1150 658 Q1128 717 1072 719 L1016 747 987 743 967 699Z"],
    [1055,621,1366,545,"M1080 596 L1095 586 Q1097 539 1134 536 Q1216 488 1257 534 L1263 552 1329 535 1356 511 1418 532 1362 586 1326 569 1300 581 Q1281 657 1205 657 L1156 679 1110 682 1097 644 1087 646Z"],
    [1136,565,1496,493,"M1168 547 L1200 527 Q1200 474 1246 471 Q1308 441 1361 475 L1374 505 1445 480 1486 454 1557 483 1506 535 1462 513 1416 536 Q1376 642 1300 634 L1264 641 Q1188 670 1191 588 L1178 587Z"],
    [1139,545,1504,422,"M1167 523 L1212 504 Q1202 434 1260 427 Q1321 395 1367 407 Q1392 411 1399 446 L1451 414 1494 385 1551 406 1508 463 1472 458 1431 480 Q1391 586 1294 582 Q1233 620 1211 557 L1178 567Z"],
    [1200,529,1546,406,"M1224 502 L1253 486 Q1246 428 1288 412 Q1397 361 1429 422 L1494 398 1536 368 1594 388 1558 444 1505 441 1461 459 Q1441 564 1348 561 Q1290 604 1271 547 L1236 563Z"],
    [1260,478,1576,380,"M1281 455 L1303 441 Q1294 368 1350 360 Q1446 322 1473 394 L1529 371 1568 343 1623 365 1588 419 1547 412 1480 437 Q1475 525 1376 526 Q1324 549 1318 499 L1297 510Z"],
    [1341,416,1628,338,"M1363 391 L1378 382 Q1374 304 1462 303 Q1529 294 1546 345 L1591 329 1615 309 1667 327 1636 377 1602 371 1548 385 Q1544 492 1432 467 Q1392 487 1384 445 L1370 441Z"],
    [1308,399,1615,321,"M1335 379 L1343 365 Q1338 296 1400 292 Q1482 269 1510 329 L1573 315 1606 291 1660 310 1624 361 1586 353 1518 371 Q1511 468 1413 458 Q1370 458 1367 429 L1344 430Z"],
    [1287,291,1603,238,"M1311 270 L1331 264 Q1331 200 1372 200 Q1495 174 1498 242 L1565 228 1594 210 1644 232 1611 275 1574 268 1501 285 Q1480 376 1397 359 Q1341 362 1333 313 L1314 315Z"],
    [1247,267,1549,235,"M1271 245 L1295 245 Q1299 195 1327 190 Q1443 161 1457 231 L1512 222 1545 204 1592 231 1554 270 1516 261 1463 270 Q1442 367 1347 338 Q1296 333 1296 290 L1273 294Z"],
    [1207,185,1487,237,"M1231 151 L1256 160 Q1273 125 1314 141 Q1415 141 1405 204 L1455 209 1493 202 1525 243 1482 273 1449 252 1402 246 Q1392 303 1281 288 Q1240 271 1241 222 L1228 220Z"],
    null,
    [1198,116,1427,274,"M1219 105 L1233 112 Q1250 89 1290 97 Q1393 108 1358 203 L1402 241 1446 253 1457 296 1414 304 1392 271 1353 248 Q1271 252 1247 237 Q1195 194 1213 166 L1204 161Z"],
    [1203,231,1489,311,"M1221 222 L1253 229 Q1260 186 1305 200 Q1386 197 1399 234 L1402 269 1461 290 1492 281 1529 316 1484 346 1453 321 1409 309 Q1381 377 1293 363 Q1232 319 1230 300 L1237 267 1223 269Z"],
    [1223,273,1498,272,"M1244 251 L1252 249 Q1260 193 1329 207 Q1402 208 1410 255 L1463 255 1497 238 1538 274 1493 310 1459 297 1419 297 Q1399 398 1303 376 Q1243 364 1251 302 L1237 300Z"],
    [1264,315,1536,259,"M1280 282 L1275 267 Q1296 209 1394 211 Q1413 216 1428 253 L1492 251 1529 227 1576 253 1541 300 1497 291 1454 298 Q1433 400 1326 387 Q1290 370 1297 327 L1279 328Z"],
    [1261,376,1523,219,"M1273 360 L1282 349 Q1250 289 1300 265 Q1390 193 1418 259 L1483 226 1502 190 1556 206 1542 252 1500 254 1447 286 Q1441 413 1353 424 Q1316 422 1303 387 L1284 400Z"]
  ];
  // The fingertips hook around the grip in sequence. The pivots sit
  // inside the brass rings of the proximal and distal finger joints.
  const thumb=contour("M812 748 Q819 733 848 743 C877 756 842 786 822 769 Q811 761 812 748Z");
  const fingers=[
    [830,618,801,655,-.118,-.39,-.248,
      contour("M844 616 Q828 593 813 622 L793 648 Q794 669 816 669 L842 630Z"),
      contour("M791 650 C785 662 778 697 787 697 Q799 703 814 665 Q811 648 791 650Z")],
    [871,641,852,693,-.038,-.49,-.271,
      contour("M884 640 Q877 619 856 630 Q844 654 838 693 Q849 714 871 699 L890 645Z"),
      contour("M839 686 C833 700 830 743 846 744 Q865 745 873 699 Q861 681 839 686Z")],
    [930,648,916,697,-.061,-.375,-.265,
      contour("M948 648 Q937 630 916 645 L900 695 Q915 714 934 701 L951 653Z"),
      contour("M901 693 Q888 746 907 749 Q928 750 933 702 Q921 685 901 693Z")],
    [994,636,973,675,-.172,-.348,-.254,
      contour("M1009 637 Q997 623 982 634 L959 669 Q958 687 987 686 L1010 645Z"),
      contour("M961 669 Q938 727 958 733 Q977 735 991 682 Q976 661 961 669Z")]
  ];
  // Couter, vambrace and wrist turn independently under the gauntlet. The
  // lip of the vambrace overlaps the couter, like their actual fluted rims.
  const couter=contour("M1351 405 Q1454 375 1522 422 Q1593 492 1562 573 C1539 657 1352 673 1343 512 Q1346 474 1343 447 Q1348 423 1351 405Z");
  const vambrace=contour("M1284 281 Q1316 256 1347 253 Q1382 254 1402 245 C1455 341 1519 369 1542 477 C1497 418 1401 389 1340 450 Q1338 369 1284 309Z");
  // Keys follow the elbow inside its armour. The forearm starts under
  // the palm and hinges around this point through the entire draw.
  const elbow=[
    [-.480,1440,512],[-.391,1436,518],[-.285,1398,584],
    [-.200,1366,651],[-.120,1345,682],[-.04,1348,680],
    [.060,1355,683],[.157,1373,667],[.219,1390,650],
    [.264,1403,657],[.307,1420,671],[.365,1436,651],
    [.425,1455,617],[.488,1487,602],[.539,1500,593],
    [.590,1501,570],[.653,1491,537],[.713,1467,516],[.757,1426,491],
    [.801,1322,427],[.829,1348,435],[.855,1389,449],
    [.889,1433,463],[.914,1450,454],[.932,1442,445]
  ];
  const palm=[
    [-.480,1090,477],[-.391,1085,483],[-.285,1034,557],
    [-.244,1012,606],[-.205,986,652],[-.154,942,683],[-.112,902,689]
  ];
  function armPose(t,gx,gy,a,radius,tilt) {
    const [,ex,ey]=sample(elbow,t);
    const q=radius*(.427-.048*ease(.75,.809,t));
    const theta=a+tilt;
    const x=gx+q*cos(theta)-8*sin(theta),y=gy+q*sin(theta)+8*cos(theta);
    const [,sx,sy]=sample(palm,t);
    const u=ease(-.2,-.112,t);
    const fx=mix(sx,x,u),fy=mix(sy,y,u);
    return {ex,ey,d:hypot(ex-fx,ey-fy),angle:atan2(ey-fy,ex-fx)};
  }

  // All four fingers and the throat of the scabbard remain locked together.
  // As the tip clears, the hand drops back independently of the blade.
  const sheathGrip=contour("M0 839 L339 756 C277 709 353 640 450 665 Q520 662 548 707 L648 679 681 669 C691 666 714 752 717 786 L570 822 Q587 856 536 854 Q485 874 408 861 L0 968Z");
  const leftShoulder=contour("M387 516 L412 489 Q387 497 405 472 Q484 349 587 342 Q697 332 691 465 L664 522 Q618 499 560 506 Q462 476 387 516Z");
  const leftUpper=contour("M145 581 Q163 554 190 540 Q226 514 266 510 Q290 505 315 511 L336 508 Q353 487 411 476 Q557 446 579 550 C559 590 489 633 454 612 Q409 622 382 631 L282 682 Q208 669 205 606 Q151 612 145 581Z");
  const leftCouter=contour("M237 883 Q244 849 249 844 C240 811 277 781 308 757 Q324 720 375 732 C418 740 456 791 452 837 Q448 852 441 862 L435 881 Q378 807 308 834 Q257 846 237 883Z");
  const wristSeal=contour("M271 692 C292 652 362 634 410 647 Q439 656 445 684 C437 720 387 739 332 752 Q269 742 271 692Z");
  const leftVambrace=contour("M41 867 Q34 835 80 792 L165 675 Q212 624 300 693 C344 713 308 780 249 818 Q228 832 202 851 C164 793 54 824 41 867Z");
  const leftElbow=[
    [.06,262,596],[.26,261,591],[.35,247,582],[.413,224,582],
    [.502,206,594],[.541,206,604],[.58,214,635],[.63,255,701],
    [.667,299,750],[.754,361,762],[.842,380,759],[.932,375,761]
  ];
  for(const part of gauntlets) if(part) part[part.length-1]=contour(part.at(-1));

  // Time, guard, sword pitch, projected length and distance to the throat.
  // The scabbard and point part company once the full length is exposed.
  const motion=[
    [-.480,751,704,-.215,1037,51],[-.23,751,704,-.215,1037,51],
    [-.13,752,708,-.217,1037,51],[-.032,752,704,-.222,1037,51],
    [.067,764,706,-.227,1037,63],[.161,834,693,-.230,1037,134],
    [.236,944,665,-.244,1037,247],[.296,1046,620,-.265,1037,359],
    [.353,1113,575,-.285,1037,470],[.405,1164,542,-.3,1037,617],
    [.45,1212,514,-.309,1037,745],[.501,1289,457,-.323,1037,897],
    [.543,1333,416,-.325,1037,1047],[.581,1325,396,-.3,1044,1084],
    [.651,1277,306,-.155,1096,1127],[.685,1249,260,-.03,1112,1127],
    [.727,1217,204,.14,1095,1127],[.757,1201,168,.292,1091,1127]
  ];
  // Distance to the pommel shortens as the foreshortened fist comes
  // forward. Register each gauntlet by its guard and pommel, so the grip
  // follows the blade through the successive elbow and finger drawings.
  const reach=[
    [-.229,338,.09],[-.155,337,.08],[-.04,343,.043],
    [.187,335,.037],[.318,338,.013],[.422,351,-.002],[.474,333,.003],
    [.563,299,.03],[.649,311,-.007],[.733,290,-.021],[.801,284,.011],
    [.867,290,-.014],[.917,281,-.043],[.932,302,-.072]
  ];
  // The sheath follows the sword until .539. The hidden .526 control
  // sets the tangent there. (P.553 - P.526) / .027 matches the velocity
  // of the throat along the blade at clearance in painting units/sec.
  const release=[
    [.526,382.26344,767.86467],[.539,348.793105,751.120341],[.553,325,765],
    [.584,304,838],[.622,305,939],[.667,367,1050],[.713,448,1070],
    [.757,482,1075],[.801,497,1079]
  ];
  const clasp=[
    [-.48,1031,506],[-.391,1026,512],[-.285,981,586],
    [-.244,968,630],[-.20,956,654],[-.155,955,665]
  ];
  const descent=[
    [.801,1189,103,.606,1080],[.823,1197,134,.531,1097],
    [.856,1207,213,.349,1141],[.883,1228,269,.072,1195],
    [.906,1252,304,-.162,1248],[.932,1261,376,atan2(-549,1208),hypot(549,1208)]
  ];

  // Time-aware cubic Hermite tangents avoid a stop at each joint key.
  function sample(track,t) {
    if(t<=track[0][0])return track[0];
    let i=1;
    while(i<track.length && track[i][0]<t)i++;
    if(i===track.length)return track[i-1];
    const a=track[i-1],b=track[i],p=track[i-2]||a,n=track[i+1]||b;
    const dt=b[0]-a[0],u=(t-a[0])/dt,v=1-u;
    const result=[t];
    for(let k=1;k<a.length;k++) {
      const s=(b[k]-p[k])/(b[0]-p[0]),d=(n[k]-a[k])/(n[0]-a[0]);
      result.push(mix(a[k],b[k],u*u*(1+2*v))+dt*u*v*(s*v-d*u));
    }
    return result;
  }
  function position(t) {
    const [,gx,gy,a,len,throat]=sample(t>=.801?descent:motion,t);
    const d=throat==null?len:min(throat,len);
    const ca=cos(a),sa=sin(a);
    const [,lipX,lipY]=t<.539?[0,gx-ca*throat,gy-sa*throat]:sample(release,t);
    return {gx,gy,a,len,d,tx:gx-ca*d,ty:gy-sa*d,
      lipX,lipY};
  }
  function exposed(frame) {
    const [,,gx,gy,tx,ty]=frame||[];
    return {gx,gy,tx,ty};
  }
  // The ink reverse is a second setup on the opposite side of the cut.
  // Record the three shortened projections along the very same tangent.
  const reverseSleeve=contour("M767 526 Q813 394 925 358 Q1027 341 1085 478 Q1086 561 1039 585 L906 613 Q807 618 767 526Z");
  const impressions=[
    contour("M0 929 L929 525 Q968 504 933 469 Q903 444 864 446 Q921 411 1007 476 Q1014 446 1036 418 Q1075 355 1140 359 L1166 393 1261 353 1274 319 1327 334 1312 387 1274 377 1200 429 1214 456 Q1394 391 1448 514 C1478 656 1332 742 1164 649 L1061 568 1041 562 Q1044 646 959 681 Q1037 599 966 561 L0 960Z"),
    contour("M0 889 L597 650 Q673 622 550 544 L512 551 Q565 493 683 582 L697 560 Q752 438 959 509 L1017 480 C1104 382 1228 382 1296 445 C1369 556 1244 716 1086 653 L941 599 820 680 738 715 724 686 Q727 768 637 816 Q711 714 635 683 L0 934Z"),
    contour("M0 895 L289 763 Q335 678 199 664 Q252 613 362 693 L398 682 Q408 609 504 608 Q621 576 667 525 Q732 473 792 451 Q786 437 824 409 Q813 406 857 369 C945 291 1061 325 1097 445 Q1134 485 1099 553 L1077 527 Q1084 615 952 622 Q937 624 923 610 Q875 679 778 699 Q746 718 600 709 Q576 771 436 811 L414 794 Q423 893 347 936 Q421 826 331 803 L0 946Z")
  ];

  class DrawScene {
    static sheet=sheet;
    static names=sheet.map(frame=>frame[1]);
    static needsWorld(w,h) { return w/h<1.61; }

    constructor(scene,art,glow,flare,surface) {
      this.w=scene.w;
      this.h=scene.h;
      this.plates=art;
      this.unit=scene.unit;
      this.glow=glow;
      this.flare=flare;
      this.surface=surface;
      this.portrait=DrawScene.needsWorld(scene.w,scene.h);
      this.narrow=ease(1.61,.54,scene.w/scene.h);
      const bank=art.lite;
      this.cell=bank && (bank.naturalWidth||bank.width)/4;
      const rows=bank && Math.round((bank.naturalHeight||bank.height)/(this.cell*9/16));
      // A cached six-row strip ends at 'ink'. Its final tile was blank.
      const count=rows===6 ? 23 : rows*4;
      this.exposures=sheet.filter((frame,i)=>i<count || art[frame[1]]);
      // A failed strip may leave only a few individual exposures. In
      // that case keep the original whole paintings until a fresh replay.
      this.rig=this.cell===656 || (!!art.torso && this.exposures.length===sheet.length);
      this.worldPlate=art.world;
      let seed=48;
      const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      this.motes=Array.from({length:131},(_,i)=>{
        const q=random(), u=random(), v=random();
        const birth=i<99 ? .122+random()*.401 : .511+random()*.031;
        const {tx:x,ty:y}=position(birth);
        const velocity=243+q*762;
        const a=(i%2?-1:1)*(.17+1.4*u)-.29+(i%7===0||i>=99?PI:0);
        return {
          q,u,v,x,y,birth,vx:cos(a)*velocity,vy:sin(a)*velocity,
          duration:.107+random()*.169
        };
      });
      const {x,y,angle,scale}=this.camera(1);
      const project=(u,v)=>[
        x+(u*cos(angle)-v*sin(angle))*scale,
        y+(u*sin(angle)+v*cos(angle))*scale
      ];
      this.hilt=project(strike[2],strike[3]);
      this.tip=project(strike[4],strike[5]);
      const [gx,gy]=this.hilt, [tx,ty]=this.tip;
      this.angle=atan2(gy-ty,gx-tx);
      this.anchor=[mix(gx,tx,.36),mix(gy,ty,.36)];
      this.guard=hypot(gx-tx,gy-ty)*.36;
    }

    // Look down along the gauntlet. Follow the sword as it clears, then
    // counter-roll and punch in on the visor. Every camera move transforms
    // the entire painting together, including the clipped portrait panel.
    camera(t) {
      const {w,h,narrow:p,portrait}=this;
      const pan=ease(-.516,-.108,t), grip=ease(-.19,.092,t);
      const lock=pulse(-.219,-.175,-.16,-.073,t);
      const pull=ease(.087,.545,t);
      const wind=ease(.523,.802,t);
      const eye=t>=.757 && t<.801, down=t>=.801;
      const shot=portrait && !eye;
      const field=eye?w:min(w,h*2.076);
      let roll=.065-.117*pan+.052*pull-p*(.102+.068*pull);
      let width=mix(mix(mix(1055,525,p),mix(887,651,p),pan)-48*grip+36*lock,mix(1667,1642,p),pull);
      let height=mix(mix(815,538,pan),H,pull);
      let aimX=mix(mix(890,819,pan)-23*grip+11*lock,838,pull)+69*sin(pull*PI);
      let aimY=mix(mix(337,669,pan)+25*grip+19*lock,466,pull);
      if(eye) {
        const u=ramp(.757,.801,t), drift=1-(1-u)**3, drive=u**7;
        roll=.084-.109*drift-.103*drive;
        width=mix(1494,1120,drift)-265*drive;
        aimX=mix(835,719,drift)-23*drive-p*(369-275*drift);
        aimY=462+34*drift-42*drive;
      } else if(down) {
        const drive=ramp(.801,.932,t)**1.54;
        roll=mix(.009+p*.062,-p*.231,drive)+.066*pulse(.801,.86,.865,.932,t);
        width=mix(1222,mix(1667,1642,p),drive);
        aimX=mix(982,min(817,H*.5*w/h+12),drive);
        aimY=mix(263,467,drive)+drive*.552*(H-min(H,width*h/field));
      } else {
        roll+=wind*(.112+.11*p);
        width-=454*wind;
        aimX+=127*wind;
        aimY-=170*wind;
      }
      const s=sin(roll), c=cos(roll);
      // Constrain the corners of the rotated viewport, not just its centre.
      width=min(width,W);
      const scale=shot ? w/(width*c-height*abs(s))
        : max(field/width,(field*c+h*abs(s))/W,(h*c+field*abs(s))/H);
      if(!shot) {
        width=(field*c+h*abs(s))/scale;
        height=(h*c+field*abs(s))/scale;
      }
      const cx=min(W-width*.5,max(width*.5,aimX));
      const cy=min(H-height*.5,max(height*.5,aimY));
      return {
        x:w*.5-scale*(cx*c-cy*s), y:h*.5-scale*(cx*s+cy*c),
        angle:roll, scale, top:cy-height*.5, height, panel:shot, gutter:(w-field)*.5
      };
    }

    world(c,t,cap) {
      const {w,h,unit,worldPlate:world}=this;
      if(w/h>1.42) {
        c.fillStyle="#080605"; c.fillRect(0,0,w,cap); c.fillRect(0,h-cap,w,cap);
        return;
      }
      const drift=ease(-.48,.715,t), rush=ease(.758,.992,t);
      const z=max(w/911,h/1727);
      const near=z*(1+.084*drift+.05*rush), far=z*(1+.025*drift+.041*rush);
      const px=(w-911*far)*(.38+.24*drift), py=min(0,.144*h-255*far);
      const mx=(w-911*near)*(.6-.19*drift);
      const gate=mix(.838,.95,ease(.68,1.61,w/h));
      const my=max(h-1727*near,gate*h-1418*near);
      if(world) {
        // These two different camera speeds meet behind the diagonal panel.
        c.drawImage(world,0,-py/far,911,cap/far,px,0,911*far,cap);
        c.drawImage(world,0,(h-cap-my)/near,911,cap/near,mx,h-cap,911*near,cap);
        c.fillStyle="rgba(8,5,3,.23)";
        c.fillRect(0,0,w,cap); c.fillRect(0,h-cap,w,cap);
      } else {
        c.fillStyle="#100c09"; c.fillRect(0,0,w,h);
        this.glow(c,w*.5,h*.81,h*.47,.68,.37);
        this.glow(c,w*.5,h*.81,h*.66,.73,.01);
        const x=px+451*far, y=py+255*far;
        this.glow(c,x,y,593*far,.97);
        c.beginPath(); c.arc(x,y,147*far,0,2*PI);
        c.fillStyle="#090705"; c.fill();
        c.strokeStyle="#fdb654"; c.lineWidth=2.3*unit; c.stroke();
        c.beginPath(); c.ellipse(x,y,285*far,28*far,-.464,0,2*PI);
        c.strokeStyle="#eca749af"; c.lineWidth=unit; c.stroke();
      }
      const gleam=pulse(-.3,.154,.367,.98,t);
      this.glow(c,px+309*far,py+284*far,163*far,gleam*.53);
      this.glow(c,mx+500*near,my+1418*near,206*near,.23+.56*rush,.52);
      c.save(); c.fillStyle="#ffd083";
      for(const {q,u,v} of this.motes) {
        const y=v*h-(t+.48)*h*(.038+.128*q);
        if(y>cap && y<h-cap-unit*23) continue;
        c.globalAlpha=.47*u*(1+sin(7*t+79*v));
        c.fillRect(q*w,y,(1+u)*unit,(1+u+rush*q*17)*unit);
      }
      c.globalAlpha=.684*pulse(.376,.75,.905,.989,t);
      c.fillStyle="#060408";
      c.fillRect(0,0,w,cap); c.fillRect(0,h-cap,w,cap);
      c.restore();
    }

    sparks(c,t) {
      c.save(); c.globalCompositeOperation="lighter";
      for(const p of this.motes) {
        const age=t-p.birth;
        if(age<=0 || age>=p.duration) continue;
        // Once a fleck leaves the lip it falls freely, independent of the
        // receding left hand. Its streak follows its instantaneous velocity.
        const u=age/p.duration;
        const x=p.x+p.vx*age, y=p.y+p.vy*age+598*age*age;
        const trail=.004+p.u*.021;
        const dx=p.vx*trail, dy=(p.vy+1196*age)*trail;
        const r=1.08+p.v*1.51;
        c.globalAlpha=(1-u*u)*(.36+p.q*.64);
        c.fillStyle=p.v>.55 ? "#ffe89a":"#ff941a";
        c.beginPath();
        c.moveTo(x-dx,y-dy);
        c.lineTo(x-dy*.081,y+dx*.081);
        c.lineTo(x+dx*.083,y+dy*.083);
        c.lineTo(x+dy*.086,y-dx*.086);
        c.fill();
        if(p.v>.79) this.glow(c,x,y,r*9,.8);
      }
      c.restore();
    }

    visor(c,t) {
      const u=ramp(.757,.801,t);
      const draw=ease(0,.621,u);
      const ignite=pulse(.484,.727,.74,.991,u);
      const charge=pulse(.129,.628,.78,1.13,u);
      const gx=658, gy=481;
      // The blade crosses the narrow, curved opening in the faceplate.
      // Only light reflected inside that opening is visible at first.
      c.save();
      if(!this.shade) {
        const sky=this.surface(c.canvas,256,144);
        const paint=sky.getContext("2d");
        paint.scale(256/W,144/H);
        const mask=paint.createRadialGradient(gx,gy,42,gx,gy,731);
        mask.addColorStop(0,"#07050363");
        mask.addColorStop(.45,"#090408b3");
        mask.addColorStop(1,"#030205ff");
        paint.fillStyle=mask; paint.fillRect(0,0,W,H);
        this.shade=sky.transferToImageBitmap?.() || sky;
      }
      c.globalAlpha=.16+.82*draw;
      c.drawImage(this.shade,0,0,W,H);
      c.globalAlpha=1;
      c.save();
      c.beginPath();
      c.moveTo(311,653);
      c.bezierCurveTo(556,472,714,459,950,331);
      c.lineTo(793,458);
      c.quadraticCurveTo(481,564,311,653);
      c.clip();
      const shineX=350+308*draw, shineY=gy-.402*(shineX-gx)+.000395*(shineX-gx)**2;
      const a=-.374;
      c.translate(shineX,shineY);
      c.rotate(a);
      this.glow(c,0,0,209+112*ignite,.83,.193);
      this.glow(c,-3,-7,328,.82,.042);
      c.transform(1,0,-.574,1,0,0);
      const reflection=c.createLinearGradient(-82,0,104,0);
      for(const [k,v] of [[0,"#7e170000"],[.38,"#ff8c1573"],[.42,"#ffce4c"],
        [.45,"#fffae7"],[.48,"#fff9bf"],[.56,"#ff971578"],[1,"#ff750000"]]) {
        reflection.addColorStop(k,v);
      }
      c.globalAlpha=1-ease(.63,.73,u);
      c.fillStyle=reflection; c.fillRect(-82,-54,186,108);
      c.restore();
      this.glow(c,shineX,shineY,139,.61*(1-ease(.64,.86,u)));
      // Spiral a few threads of gilding and ink back towards the slit.
      c.translate(gx,gy);
      for(let i=0;i<83;i++) {
        const {u:k,q,v}=this.motes[i];
        const dark=i<29, phase=ramp(.211*k,.52+.319*k,u);
        if(phase>=1 || !phase) continue;
        const angle=v*PI*2-.33*phase, s=sin(angle), b=cos(angle);
        const r=25+(dark ? 165 : 0)+(912+395*q)*(1-phase)**1.48;
        const end=r+(dark?979:73+292*q);
        const f=dark ? 30+k*k*142 : .8+3.1*k**3;
        const d=(end-r)*.13;
        c.globalAlpha=(dark ? .6 : .83)*pulse(0,.37,.69,1,phase);
        c.fillStyle=dark?"#030204":i%4 ? "#fdb456":"#fff5de";
        c.beginPath();
        c.moveTo(r*b,r*s);
        c.quadraticCurveTo((r+d*1.5)*b-(d+f)*s,(r+d*1.5)*s+(d+f)*b,
           end*b-(d)*s,end*s+(d)*b);
        c.quadraticCurveTo((r+d*1.5)*b-(d-f)*s,(r+d*1.5)*s+(d-f)*b,r*b,r*s);
        c.fill();
      }
      c.globalAlpha=1;
      c.rotate(a);
      // A single glint spreads along the gilded lip, then narrows to
      // a thread stretched across the lens just before the camera cuts.
      this.glow(c,0,0,288,charge,.3);
      this.glow(c,0,0,861,ignite,.026);
      this.glow(c,0,0,177,ignite);
      c.fillStyle="#fffbe6";
      c.globalAlpha=charge;
      const span=468*charge+391*ignite;
      const width=1.7+3.9*ignite;
      c.beginPath();
      c.moveTo(-span,0); c.lineTo(2,width);
      c.lineTo(span,0); c.lineTo(-2,-width); c.fill();
      if(ignite) {
        c.globalAlpha=ignite;
        c.rotate(.31);
        const reach=229*ignite;
        this.glow(c,0,0,814,ignite,.012);
        c.beginPath();
        for(let j=0;j<4;j++) {
          c.moveTo(-19,0);
          c.quadraticCurveTo(-2,-5,0,j%2?reach*1.78:reach*.65);
          c.quadraticCurveTo(2,-5,19,0); c.rotate(PI*.5);
        }
        c.fill();
      }
      c.restore();
    }

    // Sweep light from the moving edge back to the previous shutter
    // position. Sampling by time keeps the arc stable at any refresh rate.
    // Individual strands peel off the arc, drift and go out after impact.
    wake(c,t,frame) {
      const up=t<.757;
      if(t<.627 || t>=.97) return;
      const {gx,gy,tx,ty}=this.rig?position(t):exposed(frame);
      if(!gx)return;
      const {gx:hx,gy:hy,tx:px,ty:py}=this.rig
        ? position(max(up ? .578 : .801,t-(up ? .038 : .025)))
        : exposed(sheet[sheet.indexOf(frame)-1]);
      const theta=atan2(gy-ty,gx-tx), s=sin(theta), b=cos(theta);
      const length=hypot(gx-tx,gy-ty);
      const f=up?ramp(.627,.757,t):ramp(.801,.966,t);
      const fall=ease(.932,.97,t);
      const force=up ? .21*pulse(.62,.671,.709,.767,t) : pulse(.808,.898,.934,.97,t);
      const heat=up?force:pulse(.803,.875,.935,.969,t);
      const slide=.07+.887*ramp(.805,.941,t)**1.35;
      c.save();
      if(!up) {
        c.translate(gx,gy); c.rotate(theta);
        this.glow(c,-length*slide,-7,234,heat,.35);
        this.glow(c,-length*slide,-6,561,heat,.046);
        c.rotate(-theta); c.translate(-gx,-gy);
      }
      if(!hx || !force) { c.restore(); return; }
      const shrink=(1-.23*f)*(1-.28*fall);
      const side=up?1:-1;
      // Each contour is parametrised in blade-length and exposure units.
      function at(q,v) {
        const x=mix(gx,tx,q), y=mix(gy,ty,q);
        const X=mix(hx,px,q), Y=mix(hy,py,q);
        const pull=q*(up ? 32 : 76)*v*(v-1);
        const edge=side*min(18,89*(1-q));
        return [mix(x,X,v)+pull-edge*s,mix(y,Y,v)+edge*b];
      }
      c.globalCompositeOperation="lighter";
      const distance=up?208:309*shrink;
      const air=c.createLinearGradient(tx,ty,tx-side*s*distance,ty+side*b*distance);
      for(const [u,color] of [[0,"#ffe69a"],[.04,"#ff9741d2"],[.164,"#f77c25a2"],
        [.37,"#e9440d4a"],[1,"#e5380000"]]) air.addColorStop(u,color);
      c.fillStyle=air;
      const arc=(q,start,end,w=0)=>{
        const [sx,sy]=at(q,start);
        const [ex,ey]=at(q,end);
        const [mx,my]=at(q,(start+end)*.5);
        const cx=2*mx-(sx+ex)*.5, cy=2*my-(sy+ey)*.5;
        const spread=w/max(1,hypot(ey-sy,ex-sx));
        const dx=spread*(ey-sy), dy=spread*(sx-ex);
        c.quadraticCurveTo(cx+dx,cy+dy,ex,ey);
        if(w) c.quadraticCurveTo(cx-dx,cy-dy,sx,sy);
      };
      c.globalAlpha=force*.32;
      for(let i=0;i<3;i++) {
        const depth=1.42+.34*i;
        const k=.975+i*.012;
        const start=.084+.081*i;
        c.beginPath();
        c.moveTo(...at(start,0));
        c.lineTo(...at(.915,0)); c.lineTo(...at(k,0));
        arc(k,0,depth*shrink);
        c.bezierCurveTo(...at(.67-.21*i,(depth-.16)*shrink),...at(.32+.06*i,.14*shrink),...at(start,0));
        c.fill();
      }
      c.globalCompositeOperation="source-over";
      for(let i=0;i<84;i++) {
        const {q,u,v}=this.motes[i];
        const heavy=i<15;
        const edge=i>=49;
        if(i===15)c.globalCompositeOperation="lighter";
        const extent=edge ? 1.017-.181*u*u : .971-.743*u*u;
        const a=(v*v*.892+fall*.39+f*.16)*shrink;
        const z=a+(.11+q*(edge ? 1.85 : 1.13))*shrink;
        const thick=heavy?5+66*v*q : edge ? 1+19*u**3 : 1+7*v**4;
        c.fillStyle=heavy ? "#0a0605":i%4 ? "#ff7c1f":"#ffecab";
        c.globalAlpha=force*(heavy ? .59 : edge ? .69 : .58)*(.18+.82*v);
        c.beginPath();
        c.moveTo(...at(extent,a));
        arc(extent,a,z,thick);
        c.fill();
      }
      for(const k of [.997,.984,.968]) {
        const rim=k>.99;
        c.fillStyle=rim?"#fff7c7":"#ff9d2d";
        c.globalAlpha=force*(rim ? .83 : .36);
        c.beginPath();
        c.moveTo(...at(k,0));
        arc(k,0,(rim?1.89:1.05)*shrink,rim?7:27);
        c.fill();
      }
      // The point is incandescent for only one exposure.
      c.globalAlpha=heat;
      c.translate(gx,gy); c.rotate(theta);
      this.glow(c,-length*.629,side*11,length*.426,1,.068);
      c.fillStyle="#fff3b2";
      c.beginPath();
      c.moveTo(-length,0);
      c.lineTo(-length*.48,side*22);
      c.lineTo(-length*.089,side*12);
      c.lineTo(-length*.63,side*10);
      c.fill();
      c.restore();
    }

    light(c,t,frame) {
      if(frame[1]==="visor") return this.visor(c,t);
      this.wake(c,t,frame);
      if(t>=.801) return;
      const {gx,gy,tx,ty}=this.rig?position(t):exposed(frame);
      const pulseAtGuard=pulse(-.205,-.155,-.109,.029,t);
      if(pulseAtGuard) this.flare(c,735,686,21,pulseAtGuard*.83,-.14);
      if(!gx) return;
      this.sparks(c,t);

      const theta=atan2(gy-ty,gx-tx);
      const spark=pulse(.115,.153,.472,.621,t);
      if(spark) {
        this.glow(c,tx,ty,133,spark,.36);
        this.flare(c,tx,ty,29+23*ease(.45,.563,t),spark,theta);
      }
      const glint=pulse(.203,.329,.748,.855,t);
      if(glint) {
        const f=.61*ease(.203,.435,t)+.39*ease(.496,.761,t);
        const x=mix(gx,tx,f), y=mix(gy,ty,f);
        c.save(); c.translate(x,y); c.rotate(theta);
        this.glow(c,0,-7,267,glint*.7,.054);
        this.flare(c,0,-8,23+17*f,glint);
        c.restore();
      }
    }

    // Keep the point, helmet and crossguard in the same shot on a
    // panoramic monitor. Open the full aperture on the visor insert.
    wings(c,t,pad) {
      const {w,h,unit}=this;
      c.fillStyle="#080605";
      c.fillRect(0,0,pad,h); c.fillRect(w-pad,0,pad,h);
      c.save();
      const shift=(t+.48)*h;
      for(const {u,q,v} of this.motes) {
        const x=(q>.5 ? w-pad : 0)+v*pad;
        const y=h*u-shift*(.036+.138*v);
        c.globalAlpha=.45*v*(1+sin(7*t+79*q));
        c.fillStyle="#ffd083"; c.fillRect(x,y,1.5*unit,1.5*unit);
      }
      c.globalAlpha=.73; c.fillStyle="#e6b572";
      c.fillRect(pad-1.4*unit,0,unit,h); c.fillRect(w-pad+.4*unit,0,unit,h);
      c.restore();
    }

    // Cel access is shared by full images and the small seven-row strip.
    // Decode each contour only once. No pixel reads or per-frame filters.
    layer(c,index,mask,x=0,y=0,ox=0,oy=0,a=0,k=1) {
      const image=this.plates[index>=26?"torso":sheet[index][1]];
      c.save();
      c.translate(x,y); c.rotate(a); c.scale(k,k); c.translate(-ox,-oy);
      if(mask) {
        if(!mask.path)mask.path=new Path2D(mask.svg);
        c.clip(mask.path);
      }
      const dest=mask||{x:0,y:0,w:W,h:H};
      const w=image ? image.naturalWidth||image.width : this.cell;
      const h=image ? (image.naturalHeight||image.height)/(index>=26?2:1) : this.cell*9/16;
      const left=image?0:index%4*w,top=image?(index===27?h:0):Math.floor(index/4)*h;
      c.drawImage(image||this.plates.lite,left+dest.x*w/W,top+dest.y*h/H,
        dest.w*w/W,dest.h*h/H,dest.x,dest.y,dest.w,dest.h);
      c.restore();
    }

    curl(c,hx,hy,turn,t) {
      c.save();
      c.translate(hx,hy); c.rotate(turn); c.translate(-954,-635);
      for(const [x,y,dx,dy,bend,hook,start,link,tip] of fingers) {
        const u=ease(start,-.196,t);
        const v=ease(start+.014,-.192,t);
        c.save(); c.translate(x,y); c.rotate(bend*u); c.translate(-x,-y);
        this.layer(c,1,link);
        this.layer(c,1,tip,dx,dy,dx,dy,hook*v);
        c.restore();
      }
      c.restore();
    }

    // Project the vambrace onto its own axis. The tilt of the flared
    // cuff keeps both lips in contact with the rounded elbow plate.
    sleeve(c,ex,ey,angle,d) {
      const base=atan2(312,122);
      const w=.97;
      const slide=(d-289+hypot(d-289,19))*.5;
      const extend=slide/176;
      const depth=(d-slide-10)/288+extend;
      c.save();
      c.translate(ex,ey); c.rotate(angle);
      this.layer(c,15,couter,0,0,1453,513,-base,w);
      c.transform(depth,0,.335*extend,w,99*extend,0);
      this.layer(c,15,vambrace,0,0,1453,513,-base);
      c.restore();
    }

    sheath(c,t,lipX,lipY,a) {
      const [,x,y]=sample(leftElbow,t);
      // Source pitch is -.254 rad. Continue the blade's pitch and
      // angular velocity at clearance, easing to -.300 with zero spin.
      // The Hermite start tangent is .18929 rad/sec times .084 sec.
      const u=ramp(.539,.623,t);
      const tilt=t<.539 ? a+.254 : -.071949715+.025949715*u*u*(3-2*u)+.01590042*u*(1-u)**2;
      // Keep the wrist 314 units left and 34 up from the throat in
      // the gauntlet painting. Both recede together as the arm extends.
      const k=1-.15*ease(.29,.58,t);
      const wx=lipX+k*(-314*cos(tilt)+34*sin(tilt));
      const wy=lipY+k*(-314*sin(tilt)-34*cos(tilt));
      const axis=atan2(wy-y,wx-x);
      const d=hypot(wy-y,wx-x);
      const turn=atan2(y-465,x-517)-2.803;
      this.layer(c,11,leftUpper,x,y,225,612,turn,1.03);
      this.layer(c,26,leftShoulder);
      // The two rims of the couter stay on one hinge. Reveal the
      // rigid vambrace under them as it turns out of foreshortening.
      // The ribbed wrist can slide inside the flared end of the sleeve.
      const dmax=243,slide=(d-dmax+hypot(d-dmax,25))*.5;
      const swivel=ease(.31,.589,t);
      this.layer(c,6,wristSeal,wx,wy,390,691,mix(tilt,axis-1.06,swivel),k);
      c.save();c.translate(x,y);c.rotate(axis);
      c.beginPath();c.moveTo(122,-84);c.lineTo(110,-76);c.lineTo(44,-77);
      c.quadraticCurveTo(-17,-15,40,90);c.lineTo(345,90);c.lineTo(345,-84);c.closePath();c.clip();
      this.layer(c,13,leftVambrace,d-slide-34*(1-swivel),4,132,849,-2.24+.08*(1-swivel),1.038);
      c.restore();
      this.layer(c,14,leftCouter,x,y,369,785,axis-2.04+.145*(1-swivel),1.092);
      this.layer(c,6,sheathGrip,lipX,lipY,704,725,tilt,k);
    }

    // The sleeve turns on the shoulder under the pauldron. The wrist
    // follows the grip while the elbow travels on a separate curve.
    actor(c,t,i) {
      const {gx,gy,a,len,d,lipX,lipY}=position(t);
      const [rx,ry,px,py,glove]=gauntlets[i];
      const [,hx,hy]=i<2?sample(clasp,t):[0,gx,gy];
      const [,radius,tilt]=sample(reach,t);
      const turn=i<2?-.137*ease(-.276,-.193,t):a+tilt-atan2(py-ry,px-rx);
      const scale=i<2?1:radius/hypot(px-rx,py-ry);
      const {ex:elbowX,ey:elbowY,d:distance,angle}=armPose(t,gx,gy,a,radius,tilt);
      this.layer(c,26);
      const lift=ease(.375,.787,t);
      // Keep both ends of the hem hidden as the elbow uncovers the cape.
      if(lift && i<16) {
        c.save(); c.globalAlpha*=ease(.375,.454,t);
        this.layer(c,15,hem,408,453,409,432,-.298*(1-lift),1.02+.194*(1-lift));
        c.restore();
      }
      if(i>16)this.layer(c,17,train,566,437,602,367,-.336*ease(.794,.953,t),1.182);
      // Upper arms stay beneath their own armour, including the narrow
      // overlap at the couter when the wrist faces the camera.
      const bicep=atan2(elbowY-449,elbowX-1198)-.226;
      const k=min(1.09,hypot(elbowX-1198,elbowY-449)/256);
      this.layer(c,14,upper,elbowX,elbowY,1433,528,bicep,k);
      this.layer(c,26,shoulder);
      this.sheath(c,t,lipX,lipY,a);
      this.sleeve(c,elbowX,elbowY,angle,distance);
      // Seen edge-on at first, the thumb rolls forward as the curled
      // fingers close. The handle stays fixed behind the knuckles.
      if(i===1)this.layer(c,i,glove,hx,hy,rx,ry,turn,scale);
      if(i<3)this.layer(c,0,openHandle,gx,gy,742,704,a+tilt+.102,radius/322);
      if(i===2) {
        const curl=ease(-.204,-.109,t);
        this.layer(c,3,thumb,gx+104-11*curl,gy+12+49*curl,833,755,.43*(1-curl),.98);
        c.save();
        c.translate(gx,gy); c.rotate(turn);
        c.translate(147-7*curl,2+2*curl); c.rotate(.086*curl); c.scale(1-.109*curl,1);
        this.layer(c,2,glove,0,0,888,703,0,scale);
        c.restore();
      }
      if(i>=3)this.layer(c,i,glove,hx,hy,rx,ry,turn,scale);
      // Only exposed steel is in front of the scabbard.
      c.save();c.translate(gx,gy);c.rotate(a);
      if(d<len) {
        c.beginPath(); c.rect(-d-3,-304,500+d,608);
        c.rect(-138,-270,192,206);c.rect(-138,64,192,206);c.clip();
      }
      if(i<16)this.layer(c,11,steel,0,0,1341,416,.322,len/1036.1);
      else this.layer(c,21,contact,0,0,1261,376,.4266,len/1326.902);
      c.restore();
      if(i===0)this.layer(c,i,glove,hx,hy,rx,ry,turn,scale);
      if(i===1)this.curl(c,hx,hy,turn,t);
    }

    follow(c,t,frame) {
      const [start,,gx,gy,tx,ty,from,to,zoom]=frame;
      const next=sheet[sheet.indexOf(frame)+1];
      const u=ramp(start,next?.[0] ?? 1.039,t);
      const x=this.rig ? mix(1178,334,ramp(1.014,1.039,t)) : mix(from,to,next ? u : 1-(1-u)**2);
      const [,,ax,ay,bx,by]=strike;
      const y=ay+(x-ax)*(by-ay)/(bx-ax);
      const turn=atan2(ay-by,ax-bx)-atan2(gy-ty,gx-tx);
      const k=this.rig ? 1.16+.051*(1-ease(1.014,1.023,t)) : zoom;
      c.translate(x,y); c.rotate(turn); c.scale(k,k); c.translate(-gx,-gy);
    }

    negative(c,t,i) {
      const u=ramp(1.014,1.039,t),v=ease(1.014,1.039,t);
      this.layer(c,27,undefined,910-158*u,470+15*u,836,470,.045-.092*u,1.147);
      if(i===24 && u>.66)this.layer(c,25,reverseSleeve,1150-158*v,477,954,423,.18-.31*v,1.08);
      c.save(); this.follow(c,t,sheet[i]);
      this.layer(c,i,impressions[i-23]);
      c.restore();
    }

    paint(c,t,paper=false) {
      const {unit}=this;
      const {x,y,scale,angle,top,height,panel,gutter}=this.camera(t);
      const list=this.exposures;
      let i=list.length-1;
      while(i>0 && list[i][0]>t+1e-8) i--;
      const frame=list[i];
      if(panel) {
        // The painted panel hides the middle of both backgrounds. Its
        // farthest exposed corner bounds each half of the parallax view.
        const reach=(scale*height-this.w*abs(sin(angle)))/cos(angle);
        const cap=min(this.h*.5,Math.ceil((this.h-reach)*.5)+2);
        if(cap>0) this.world(c,t,cap);
      }
      c.save();
      if(gutter>0) {
        this.wings(c,t,gutter);
        c.beginPath(); c.rect(gutter,0,this.w-2*gutter,this.h); c.clip();
      }
      c.translate(x,y); c.rotate(angle); c.scale(scale,scale);
      if(panel) {
        const pad=unit/scale;
        for(const side of [-1,1]) {
          const y=side<0?top:top+height;
          c.fillStyle="#080503"; c.fillRect(-2,y,W+4,side*pad*14);
          c.fillStyle="#deaf66"; c.fillRect(-2,y+side*pad*1,W+4,side*pad*2);
        }
        c.beginPath(); c.rect(0,top,W,height); c.clip();
      }
      if(frame[6]&&!this.rig) this.follow(c,t,frame);
      const plate=this.plates[frame[1]];
      if(this.rig && i<22 && i!==16) this.actor(c,t,i);
      else if(this.rig&&i>=23)this.negative(c,t,i);
      else if(plate) c.drawImage(plate,0,0,W,H);
      else {
        const cell=sheet.indexOf(frame), dx=this.cell, dy=dx*9/16;
        c.drawImage(this.plates.lite,cell%4*dx,Math.floor(cell/4)*dy,dx,dy,0,0,W,H);
      }
      if(!paper) this.light(c,t,frame);
      c.restore();
    }
  }
  globalThis.DrawScene=DrawScene;
})();
