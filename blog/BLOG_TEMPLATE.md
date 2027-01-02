# Blog post template (soft look, same as the home page)

Copy `blog/posts/cultivation-ai/index.html` to `blog/posts/<slug>/index.html` and edit the marked parts. Shared CSS/JS come from `/assets/site.css` and `/assets/site.js`; the nav between the `site-nav` markers is written by `tools/site_nav.py` (add the new post's folder to nothing: it finds every `blog/posts/*/index.html`; run it after copying). See `.claude/CLAUDE.md` for the full workflow.

## Skeleton

```html
<!DOCTYPE html>
<html lang="en" class="post-pg soft soft-ui one-lang">
<head>
  <!-- analytics block (GA, Cloudflare, GoatCounter): copy verbatim from an existing post -->
  <meta charset="UTF-8">
  <!-- ?notrack=1 guard against Cloudflare's injected beacon (inline <script>): copy verbatim from an existing post -->
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>POST TITLE - Yizhou Yu</title>
  <meta name="description" content="ONE-SENTENCE DEK">
  <link rel="canonical" href="https://yizhouyu.dev/blog/posts/SLUG/">
  <link rel="alternate" type="application/rss+xml" title="Yizhou Yu · Writing" href="https://yizhouyu.dev/blog/feed.xml">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="Yizhou Yu">
  <meta property="og:title" content="POST TITLE">
  <meta property="og:description" content="ONE-SENTENCE DEK">
  <meta property="og:url" content="https://yizhouyu.dev/blog/posts/SLUG/">
  <meta property="og:image" content="https://yizhouyu.dev/blog/posts/SLUG/images/og.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:site" content="@yizhou_yu">
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"BlogPosting","headline":"POST TITLE","description":"ONE-SENTENCE DEK","datePublished":"YYYY-MM-DDT09:00:00-04:00","dateModified":"YYYY-MM-DDT09:00:00-04:00","url":"https://yizhouyu.dev/blog/posts/SLUG/","mainEntityOfPage":"https://yizhouyu.dev/blog/posts/SLUG/","image":"https://yizhouyu.dev/blog/posts/SLUG/images/og.jpg","keywords":"TAGS","inLanguage":"en","author":{"@type":"Person","name":"Yizhou Yu","url":"https://yizhouyu.dev/"}}</script>
  <meta name="color-scheme" content="light dark">
  <!-- favicon + theme snippet: copy verbatim -->
  <!-- Archivo link + Noto Sans SC link ending in &text= (filled by tools/cjk_subset.py) -->
  <link rel="stylesheet" href="/assets/site.css?v=34d5b587">
<!-- site-head: written by tools/site_nav.py; do not edit here -->
<link rel="stylesheet" href="/assets/nav.css?v=d5e411e3">
<!-- /site-head -->
</head>
<body>
<!-- site-nav: written by tools/site_nav.py (the one template of the site nav); do not edit here -->
<div class="snav-wrap"><header class="snav">
    <div class="brand">
      <a class="yzy" href="/" aria-label="YZY — Yizhou Yu, home"><span class="y1">Y</span><span class="z">Z</span><span class="y2">Y</span></a>
      <span class="who"><span lang="en">Yizhou Yu</span><span lang="zh-Hans">俞奕舟</span></span>
    </div>
    <nav class="cells" aria-label="Site">
      <a href="/blog/" aria-current="page"><span lang="en">Writing</span><span lang="zh-Hans">文章</span></a>
      <a href="/demo/"><span lang="en">Demos</span><span lang="zh-Hans">作品</span></a>
      <a href="/vlogs/"><span lang="en">Vlogs</span><span lang="zh-Hans">视频</span></a>
      <a href="/weeks/"><span lang="en">Weeks</span><span lang="zh-Hans">周历</span></a>
      <span class="nav-sep" aria-hidden="true"></span>
      <a href="/#now" data-sec="now"><span lang="en">Now</span><span lang="zh-Hans">近况</span></a>
      <a href="/#contact-sec" data-sec="contact-sec"><span lang="en">About</span><span lang="zh-Hans">关于</span></a>
      <a href="/#work" data-sec="work"><span lang="en">Work</span><span lang="zh-Hans">工作</span></a>
    </nav>
    <div class="lg" role="group" aria-label="Language / 语言" data-off aria-hidden="true"><button type="button" data-lang-set="en" lang="en" disabled tabindex="-1">EN</button><button type="button" data-lang-set="zh" lang="zh-Hans" disabled tabindex="-1">中文</button></div>
    <button class="tt" type="button" data-theme-toggle><svg class="tt-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M8 1.75a6.25 6.25 0 0 1 0 12.5z" fill="currentColor"/></svg><span data-theme-label>Light</span></button>
</header></div>
<script src="/assets/nav.js?v=50c4dd21"></script>
<!-- /site-nav -->
<div class="frame">
  <div class="page" style="grid-template-columns:minmax(0,1fr)">
    <main class="main">
      <article data-tags="Tag1,Tag2">
        <header class="ph bh">
          <svg class="topo" viewBox="0 0 1320 420" preserveAspectRatio="xMaxYMid slice" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="1"><path d="M1025 150C1027 152 1029 154 1029 157C1029 159 1026 162 1024 163C1021 165 1017 166 1014 167C1010 168 1007 169 1004 169C1001 170 999 171 996 171C993 172 991 173 988 173C985 174 982 173 980 173C977 173 974 172 972 172C969 171 967 171 964 170C961 170 957 170 954 170C951 170 946 169 943 168C940 167 937 165 936 163C935 161 936 158 937 156C939 153 942 151 944 150C945 148 947 146 948 145C949 143 948 142 948 140C948 138 947 135 948 133C948 131 949 128 951 127C953 125 957 124 960 123C963 122 967 122 970 122C973 122 976 122 980 122C983 122 986 122 989 122C992 123 995 124 997 126C999 127 1001 130 1002 131C1003 133 1002 136 1003 137C1004 139 1005 140 1007 141C1009 142 1012 143 1015 144C1018 146 1023 147 1025 150Z"/><path d="M1078 150C1081 154 1081 160 1078 164C1075 168 1068 172 1063 175C1057 178 1049 180 1043 182C1037 184 1032 186 1027 188C1022 190 1018 192 1012 194C1007 195 1002 196 996 197C991 197 985 196 980 195C974 195 969 194 964 194C958 194 953 194 946 194C939 194 931 195 924 194C917 193 909 191 904 188C900 185 897 180 897 175C897 170 901 165 904 161C907 156 912 153 913 150C915 146 915 144 915 140C914 136 911 132 910 128C910 124 909 118 911 114C913 110 918 106 923 104C928 101 935 99 941 98C947 97 954 96 960 95C967 95 973 94 980 94C986 94 993 95 998 96C1004 98 1009 102 1013 105C1016 109 1017 114 1020 117C1022 120 1022 124 1026 126C1029 128 1034 129 1040 131C1046 133 1055 134 1061 137C1068 141 1076 145 1078 150Z"/><path d="M1132 150C1133 156 1127 164 1121 170C1114 176 1103 181 1095 185C1086 190 1078 193 1070 196C1063 200 1057 204 1051 207C1044 210 1037 214 1029 215C1021 217 1012 218 1004 218C996 218 988 217 980 217C971 217 964 218 955 219C946 220 935 223 925 223C914 223 900 224 891 221C882 218 872 213 868 207C864 201 865 191 867 184C869 177 875 170 878 164C881 159 883 155 882 150C882 144 877 140 874 134C871 128 866 121 866 114C866 108 868 100 873 95C878 89 887 85 895 81C904 78 914 76 923 74C932 71 941 69 951 68C960 67 970 65 980 66C989 67 999 70 1006 74C1014 78 1020 84 1024 89C1029 95 1031 101 1035 104C1040 108 1044 110 1052 112C1060 114 1072 115 1083 117C1094 120 1109 124 1117 129C1125 135 1131 143 1132 150Z"/><path d="M1179 150C1176 159 1164 168 1154 175C1145 183 1133 188 1124 194C1114 200 1107 205 1099 211C1091 216 1084 222 1074 226C1065 230 1055 234 1044 236C1033 238 1022 238 1011 238C1000 239 991 239 980 241C968 243 957 247 944 249C931 252 914 256 900 256C886 255 869 252 860 247C850 241 843 230 841 221C838 212 844 200 846 191C848 182 853 175 853 168C852 161 848 156 843 150C839 143 829 135 825 127C821 118 817 108 819 100C821 91 829 83 837 76C846 70 858 65 870 61C881 56 893 52 905 49C916 46 928 42 941 41C953 39 968 39 980 42C991 44 1003 51 1012 57C1021 63 1027 72 1034 77C1040 83 1044 87 1053 90C1062 93 1074 92 1088 94C1102 95 1123 96 1137 101C1151 105 1168 113 1175 121C1182 129 1182 140 1179 150Z"/><path d="M1215 150C1208 161 1193 170 1183 179C1172 188 1162 196 1153 203C1144 211 1138 219 1129 226C1119 233 1109 240 1097 245C1085 249 1071 252 1058 254C1045 257 1031 257 1018 260C1005 262 994 266 980 271C965 275 949 283 931 286C914 289 892 292 876 288C860 285 843 277 835 267C826 257 824 242 823 230C822 218 828 206 828 197C827 187 826 181 820 173C815 165 802 159 793 150C785 140 773 129 770 119C767 108 769 96 774 86C780 76 793 67 805 60C816 52 831 46 844 40C858 34 871 28 885 23C900 19 916 15 932 15C948 15 965 18 980 23C994 28 1006 38 1016 45C1027 52 1033 60 1043 64C1054 68 1063 68 1079 69C1094 70 1116 67 1136 69C1155 71 1181 75 1196 82C1211 89 1223 102 1227 113C1230 124 1222 138 1215 150Z"/><path d="M1242 150C1233 162 1220 173 1210 183C1201 194 1195 204 1186 214C1178 223 1170 234 1158 242C1147 249 1132 256 1117 261C1103 266 1086 268 1071 272C1056 276 1043 280 1028 286C1012 292 998 301 980 308C961 314 938 324 917 325C897 326 872 324 855 316C839 309 826 293 819 279C812 266 814 248 812 236C810 223 811 213 805 204C799 194 787 189 775 180C763 171 744 161 734 150C725 138 716 123 716 111C717 98 725 85 735 73C744 62 760 53 774 44C788 34 802 26 817 18C833 11 849 2 867 -1C884 -5 906 -7 925 -5C943 -3 964 4 980 11C995 18 1007 30 1020 35C1033 41 1041 44 1057 45C1073 46 1093 40 1115 40C1138 39 1169 36 1192 40C1215 44 1240 54 1252 65C1265 76 1268 93 1266 107C1265 121 1251 137 1242 150Z"/><path d="M1265 150C1257 164 1250 176 1242 188C1235 201 1231 213 1221 225C1212 236 1200 247 1185 255C1171 264 1152 269 1135 276C1119 282 1102 285 1086 293C1070 300 1057 310 1040 320C1022 329 1002 344 980 351C957 358 928 364 905 361C882 358 857 347 842 334C826 322 819 300 812 285C805 270 807 254 800 242C793 230 784 224 770 215C756 206 733 199 717 188C701 177 681 164 673 150C665 135 664 118 669 104C673 89 687 75 699 62C711 50 727 38 742 27C757 16 771 4 789 -3C807 -12 828 -20 850 -23C872 -25 898 -22 920 -18C942 -13 962 -1 980 5C997 11 1008 19 1025 21C1042 23 1057 18 1080 15C1103 12 1134 3 1162 2C1190 2 1226 3 1248 11C1270 19 1289 36 1296 51C1304 66 1298 87 1293 103C1288 120 1274 135 1265 150Z"/><path d="M1292 150C1287 165 1285 179 1279 194C1273 208 1266 223 1255 235C1243 247 1225 258 1208 267C1191 276 1171 282 1154 291C1137 300 1124 309 1107 320C1091 332 1076 350 1055 362C1033 374 1006 389 980 393C953 398 919 396 896 387C872 378 851 358 836 342C821 325 817 303 808 289C798 274 792 263 778 253C763 244 741 239 720 230C699 221 670 211 652 198C635 184 621 166 617 150C613 133 621 114 628 98C636 81 651 66 664 52C677 37 690 22 707 9C723 -3 741 -17 763 -25C785 -33 813 -38 839 -37C865 -37 895 -29 918 -23C942 -17 960 -5 980 -2C999 0 1012 0 1034 -4C1056 -8 1082 -20 1111 -26C1141 -32 1181 -40 1212 -38C1243 -35 1277 -26 1296 -12C1314 0 1323 23 1326 42C1328 61 1318 83 1312 100C1307 118 1298 134 1292 150Z"/><path d="M1326 150C1324 166 1324 183 1317 199C1310 215 1297 231 1282 244C1268 257 1246 266 1229 278C1211 289 1195 298 1179 311C1163 324 1153 341 1135 357C1117 374 1097 396 1071 408C1045 420 1009 430 980 428C950 427 915 413 891 399C867 385 851 360 836 342C820 325 814 308 798 296C782 285 764 280 741 272C717 265 683 260 658 249C633 238 604 224 590 207C575 190 570 169 571 150C571 130 583 111 592 92C601 74 613 57 626 40C639 23 652 5 671 -8C691 -22 716 -35 743 -41C770 -47 806 -46 835 -43C864 -40 893 -29 917 -25C942 -21 958 -16 980 -19C1001 -23 1020 -35 1048 -45C1077 -54 1114 -71 1149 -77C1184 -82 1229 -83 1258 -75C1288 -67 1314 -48 1328 -29C1342 -10 1342 15 1343 37C1343 58 1335 79 1332 98C1329 116 1329 133 1326 150Z"/><path d="M1365 150C1364 168 1361 187 1351 204C1341 221 1321 236 1305 251C1289 265 1268 276 1253 290C1238 305 1228 321 1214 339C1200 358 1189 383 1168 402C1146 420 1117 442 1086 450C1054 458 1012 457 980 448C947 440 915 417 891 399C867 382 854 358 834 344C815 330 801 321 777 314C752 306 719 306 689 299C658 292 619 284 593 270C568 255 547 235 537 215C526 195 529 171 532 150C535 128 545 107 553 87C562 66 570 45 585 27C599 8 616 -11 641 -24C666 -36 701 -45 734 -49C766 -52 805 -45 836 -42C866 -40 891 -31 915 -33C939 -34 954 -42 979 -53C1005 -64 1033 -87 1068 -99C1102 -112 1149 -127 1187 -127C1224 -128 1267 -118 1293 -103C1320 -89 1336 -61 1346 -38C1357 -15 1354 10 1356 33C1358 55 1357 74 1359 94C1361 113 1367 131 1365 150Z"/><path d="M1403 150C1400 169 1389 190 1377 208C1364 226 1342 241 1328 258C1313 275 1301 289 1290 309C1279 329 1275 354 1261 377C1246 400 1229 430 1202 447C1174 464 1133 478 1096 479C1059 480 1013 466 980 452C946 438 918 411 893 395C867 379 852 363 826 355C801 346 773 347 740 343C707 339 663 339 629 330C594 321 557 306 535 288C513 269 501 244 494 221C488 198 493 173 495 150C498 126 502 103 510 80C518 58 526 33 545 14C563 -4 591 -23 623 -33C654 -44 699 -46 734 -48C770 -49 807 -41 836 -42C865 -43 883 -44 907 -55C931 -65 949 -88 979 -105C1010 -123 1050 -150 1089 -160C1129 -171 1181 -176 1219 -170C1256 -163 1291 -141 1314 -120C1337 -99 1345 -68 1355 -43C1365 -18 1367 5 1373 27C1380 49 1389 68 1394 88C1399 109 1406 130 1403 150Z"/><path d="M692 330C690 332 687 334 685 335C682 337 679 338 677 340C675 341 673 342 671 344C669 345 667 346 665 347C662 348 659 349 657 349C654 350 651 350 648 350C645 350 643 351 640 351C636 352 633 353 630 354C626 354 621 355 618 355C614 354 610 353 608 352C605 350 604 347 604 345C604 343 605 340 606 339C606 337 606 335 606 334C605 332 603 331 601 330C600 328 597 326 596 324C595 322 595 320 596 318C597 316 599 314 602 313C604 311 607 310 610 309C613 308 616 307 619 306C623 306 626 305 629 304C633 304 636 304 640 305C643 306 646 308 648 309C650 310 651 312 653 313C655 314 657 315 660 315C663 316 667 315 671 316C675 316 680 316 684 318C688 319 691 321 692 323C694 325 693 327 692 330Z"/><path d="M735 330C732 333 726 337 723 340C719 343 717 346 713 349C710 352 708 355 704 358C699 360 694 363 689 364C684 366 678 366 672 367C667 369 662 369 657 371C651 373 646 375 640 377C633 379 625 382 618 383C610 383 601 383 595 381C589 379 584 374 581 370C578 366 579 361 578 357C577 353 579 349 577 346C575 343 572 341 568 339C564 336 557 333 554 330C550 326 547 322 546 318C546 314 549 310 552 306C555 303 561 300 566 297C571 294 576 291 582 289C587 287 593 284 599 283C605 282 613 281 620 281C626 282 634 284 640 286C645 288 650 292 654 294C659 296 662 297 667 298C672 298 679 297 686 297C694 297 705 296 713 297C722 298 731 300 736 304C741 307 743 312 743 316C743 321 738 326 735 330Z"/><path d="M771 330C767 335 764 340 760 345C757 350 755 355 751 359C746 364 741 368 734 371C727 375 719 377 711 379C703 382 696 383 689 386C681 389 675 393 667 397C659 401 650 406 640 409C629 412 616 414 605 413C595 412 583 408 576 403C569 398 566 389 562 383C559 377 560 371 557 366C554 361 550 359 543 355C537 352 526 349 519 345C512 340 502 335 499 330C495 324 495 317 497 311C499 306 505 300 511 295C516 290 523 286 530 281C537 277 544 272 552 269C560 265 570 262 580 261C590 260 602 261 612 263C622 265 631 270 640 272C648 275 653 278 660 279C668 279 675 278 686 276C696 275 710 271 723 271C736 271 753 272 763 275C773 278 782 284 785 291C789 297 786 305 784 311C781 318 775 324 771 330Z"/><path d="M806 330C804 337 803 343 800 350C797 356 793 363 786 369C780 374 770 379 761 383C752 388 742 390 733 395C724 399 718 404 709 410C700 416 692 424 681 430C669 435 654 442 640 443C625 444 608 442 595 438C583 433 572 423 565 416C557 408 555 399 549 392C544 386 539 382 531 378C522 374 509 372 497 368C485 363 470 358 461 352C452 346 446 337 445 330C443 322 448 313 452 306C457 298 464 291 471 284C478 278 484 271 493 265C502 259 512 252 524 249C536 246 552 244 566 244C580 245 595 249 608 252C620 254 629 259 640 260C650 261 657 259 669 257C682 254 696 248 713 245C729 242 751 239 767 241C783 242 800 248 809 254C818 261 821 272 822 281C823 289 818 299 815 307C812 315 809 322 806 330Z"/><path d="M846 330C845 338 845 347 840 355C835 363 826 370 817 377C808 384 796 388 786 395C777 401 770 406 761 414C753 422 747 432 736 441C725 450 712 461 695 466C679 471 657 473 640 471C622 468 603 459 589 451C576 443 568 431 558 423C549 415 543 409 532 404C521 400 506 399 491 395C476 392 454 389 440 383C425 377 411 368 404 359C397 350 397 339 398 330C399 320 405 310 410 300C415 291 421 282 429 273C436 264 444 255 457 248C469 242 486 236 503 234C520 232 541 234 558 235C575 237 590 242 604 243C618 244 626 243 640 240C653 236 666 228 684 222C701 217 725 208 746 207C767 205 792 207 808 212C824 218 836 229 842 240C849 250 848 263 848 274C849 284 846 294 845 303C845 313 847 321 846 330Z"/><path d="M888 330C886 340 881 350 874 359C866 368 853 376 844 384C835 393 826 399 819 409C812 418 809 430 800 441C792 453 783 468 768 477C752 486 729 495 708 496C687 498 660 492 640 486C619 479 602 465 587 456C572 448 564 438 550 433C536 428 521 427 503 425C484 422 459 423 439 418C419 414 396 407 382 398C368 390 359 377 355 366C351 354 354 341 355 330C357 318 360 306 365 295C370 283 374 271 385 261C395 252 410 241 428 236C446 230 471 228 492 227C513 226 536 231 554 231C571 231 583 232 598 228C612 223 622 214 640 205C657 197 679 183 702 177C725 171 756 167 778 169C801 172 823 182 837 192C851 202 857 218 863 230C869 243 869 256 872 267C875 279 879 288 882 299C884 309 889 319 888 330Z"/></g></svg>
          <div class="bh-in">
            <p class="crumbs"><a class="cap" href="/blog/">← Writing</a><span class="cap">/</span><span class="cap">Essay 04 of 04</span></p>
            <h1>POST TITLE (wrap Chinese in <span class="zh" lang="zh-Hans">…</span>)</h1>
            <p class="dek">ONE-SENTENCE DEK (same as meta description)</p>
          <div class="facts">
            <div><span class="cap">Published</span><b><time datetime="YYYY-MM-DD">Mon D, YYYY</time></b></div>
            <div><span class="cap">Reading</span><b data-reading>N min</b></div>
            <div class="gc-wait"><span class="cap">Read by</span><b data-gc-path="/blog/posts/SLUG/" hidden></b><b class="gc-fallback" aria-hidden="true">&nbsp;</b></div>
            <div><span class="cap">Filed</span><b>Topic · Topic</b></div>
          </div>
          </div>
        </header>
        <figure class="cover"><img src="/blog/posts/SLUG/images/cover.jpg" alt="…"></figure>
        <div class="bodywrap">
          <div class="post-content">
            <!-- body: h2, p, ul/ol, h3, img, table, blockquote, code, hr. Only these are styled. -->
          </div>
          <footer class="after">
            <nav class="pn" aria-label="More writing">
              <a class="prev" href="/blog/posts/OLDER/" rel="prev"><span class="cap">← Older</span><h3>Older title</h3></a>
              <a class="next" href="/blog/posts/NEWER/" rel="next"><span class="cap">Newer →</span><h3>Newer title</h3></a>
            </nav>
            <div class="comments" data-giscus></div>
          </footer>
        </div>
      </article>
    </main>
  </div>
  <!-- footer.foot: copy verbatim -->
</div>
<script src="/assets/site.js?v=6148ad05"></script>
</body>
</html>
```

## Notes

- `site.js` fills in reading time, the live view count, the Giscus comments (at `[data-giscus]`) and the pull-quote style. The "N min" in the HTML is only a fallback.
- Look: the `<html>` class `post-pg soft soft-ui one-lang` gives the home page's soft look (faint page, white sheet with contour lines, rounded body card); all of it is in `/assets/site.css`, so never add per-post CSS. `one-lang` keeps a Chinese word such as 养成系 visible in an English title. The `<svg class="topo">` in the head is the same on every page: copy it as is.
- The list entry in `blog/index.html` is `<li class="item"><a class="card" href="…">` like the others (`tools/build_feed.py` reads it).
- Use root-absolute paths for links and images.
- First `<h2>` is numbered 01 automatically.
- Omit the `prev` or `next` link at either end of the series.
- After editing: `python3 tools/cjk_subset.py`.
- Checklist: list entry in `blog/index.html` + home "Writing" + `paths` in `assets/site.js` + a `<url>` in `sitemap.xml` + `python3 tools/build_feed.py` (RSS); cover, `cover-thumb` and a 1200×630 `og.jpg` (JPEG, for link previews); dark mode and 375 px checked.
- Embed a YouTube video with `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/VIDEO_ID" title="…" loading="lazy" allowfullscreen …></iframe></div>` plus a `<p class="video-cap">` with a "Watch on YouTube" link.
