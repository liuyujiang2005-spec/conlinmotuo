// 泰文文字表，对照 zh.ts 保留相同键和占位符。
// 没填的(空字符串)游戏里会先显示中文, npm test 会列出还有多少条没填。
// {name} 这样的花括号是占位符, 翻译时保留原样; <b>…</b> 是加粗, 也保留。
export const th: Record<string, string> = {
    'tut.keyCat': 'กดสเปซบาร์อีกครั้งเพื่อโดดซ้ำ',
    'tut.touchCat': 'แตะอีกครั้งเพื่อโดดซ้ำ',
    'hud.rideElephant': 'ขี่ช้าง',
    'hud.catJump': 'แมวช่วยโดดซ้ำ',
    'hud.dogGuard': 'สุนัขรับแรงชน',
    'hud.eagleAloft': 'อินทรีพาบิน',
    'hud.unit': 'ม.',
    'hud.pursuit': 'หินไล่ตามติด',
    'hud.safety': 'ระยะห่างจากหิน',
    'hud.areaTier': '{zone} · {tier}',
    'over.sameTrail': 'วิ่งเส้นทางเดิมอีกครั้ง · #{seed}',
    'menu.preparing': 'กำลังเตรียมรถ…',
    'menu.ride': 'ออกเดินทาง',
    'menu.garage': 'โรงรถ',
    'menu.trailhead': 'กลับจุดเริ่มต้น',
    'menu.location': 'เชียงใหม่ · ประเทศไทย',
    'menu.controls': 'แตะเพื่อกระโดด กดค้างกลางอากาศเพื่อตีลังกา',
    'menu.keys': 'กดสเปซบาร์เพื่อกระโดด กดค้างกลางอากาศเพื่อตีลังกา',
    'menu.record': 'ไกลที่สุด {n} เมตร',
    // ---- 游戏名 ----
    'game.title': 'มอเตอร์ไซค์ป่า',
    'game.titleThai': 'มอเตอร์ไซค์ป่า',
    'game.titleEn': 'JUNGLE MOTO',
    // ---- 摩托 ----
    'bike.starter': 'รถเก่าคู่ใจ', // 破旧摩托
    'bike.jungle': 'สตรีทไบค์สีเขียวป่า', // 丛林绿街车
    'bike.thai': 'ครุยเซอร์สไตล์ไทย', // 泰式巡航机车
    'bike.gold': 'แรลลีไบค์สีทอง', // 金色拉力机车
    'bike.blackgold': 'สปอร์ตไบค์ดำทอง', // 黑金仿赛机车
    'bikeDesc.starter': 'รถเริ่มต้น ไม่มีโบนัส', // 新手车，无属性
    'bikeDesc.jungle': 'กระโดดได้สูงขึ้น', // 跳得高一点
    'bikeDesc.thai': 'เริ่มพร้อมโล่ 1 ชั้น', // 开局一次护盾
    'bikeDesc.gold': 'ดูดเหรียญได้ไกลขึ้น', // 金币磁铁范围大
    'bikeDesc.blackgold': 'กระโดดสูง โล่ และแม่เหล็ก โบนัสแต่ละอย่างน้อยลง', // 跳高 + 护盾 + 磁铁（各弱一点）
    // ---- 衣服 / 动物装扮(短名) ----
    'cos.default': 'เสื้อยืดสีส้ม', // 橙色 T 恤
    'cos.rider-floral': 'เสื้อลายดอก', // 泰式花衬衫
    'cos.rider-explorer': 'ชุดนักสำรวจ', // 丛林探险服
    'cos.rider-apron': 'ผ้ากันเปื้อนตลาดนัด', // 夜市摊主围裙
    'cos.rider-songkran': 'เสื้อลายสงกรานต์', // 宋干节花衬衫
    'cos.cat-bandana': 'ผ้าผูกคอ', // 小头巾
    'cos.cat-vest': 'เสื้อกั๊ก', // 小背心
    'cos.cat-glasses': 'แว่นกันแดด', // 墨镜
    'cos.dog-bandana': 'ผ้าผูกคอลายไทย', // 泰式头巾
    'cos.dog-cape': 'ผ้าคลุม', // 小披风
    'cos.dog-collar': 'ปลอกคอ', // 项圈
    'cos.eagle-gold': 'ขนสีทอง', // 金色羽毛
    'cos.eagle-band': 'ผ้าคาดหัวสีแดง', // 红色头带
    'cos.elephant-blanket': 'ผ้าคลุมหลัง', // 彩色披毯
    'cos.elephant-headdress': 'เครื่องประดับหัว', // 头饰
    'cos.petFull': '{item}สำหรับ{animal}', // {animal}·{item}
    // ---- 动物 ----
    'animal.cat': 'แมว', // 猫
    'animal.dog': 'สุนัข', // 狗
    'animal.eagle': 'อินทรี', // 老鹰
    'animal.elephant': 'ช้าง', // 大象
    // ---- 区域 / 速度段 ----
    'zone.jungle': 'ป่าเชียงใหม่',
    'zone.bamboo': 'ป่าไผ่',
    'zone.terraces': 'นาขั้นบันได',
    'zone.temple': 'วัดโบราณ',
    'zone.river': 'หุบเขาริมน้ำ',
    'tier.0': 'เริ่มต้น',
    'tier.1': 'เร่งความเร็ว',
    'tier.2': 'ทางยาก',
    'tier.3': 'ทางโหด',
    // ---- 新手提示(障碍头上的小气泡) ----
    'hint.vine': 'ขี่ลอดไป',
    'hint.gap': 'กระโดดข้ามเหว',
    // ---- 游戏中的提示 ----
    'crash.warning': 'ล้มอีกครั้ง หินจะตามทัน',
    'blocked.dog': 'สุนัขช่วยรับแรงชน',
    'blocked.shield': 'ใช้โล่แล้ว',
    'dismount.gap': 'ลงจากช้าง เตรียมกระโดด',
    'flip.perfect': 'ลงพื้นสวย!',
    'flip.one': 'ตีลังกา +{coins}',
    'flip.many': 'ตีลังกา ×{n} +{coins}',
    'banner.newBest': 'สถิติใหม่!',
    // ---- 顶部状态栏 ----
    'hud.dist': '{m} ม. · {tier}',
    'hud.best': 'ไกลสุด {m} ม.',
    'hud.chaser': 'หินยักษ์',
    'hud.bestFlag': 'สถิติ',
    'hud.signM': '{m} ม.',
    'daily': 'รางวัลเข้าเกมวันนี้ +{n} เหรียญ', // 今天登录 +{n} 金币
    'dailyShort': '(รางวัลวันนี้ +{n} เหรียญ)', // （今天登录 +{n} 金币）
    // ---- 菜单 / 车库 ----
    'menu.start': 'ออกเดินทาง', // ▶ 开始跑
    'menu.myCoins': 'เหรียญของฉัน {n}', // 我的金币：{n}
    'tab.bike': 'มอเตอร์ไซค์', // 摩托
    'tab.rider': 'ชุดนักขี่', // 骑手衣服
    'tab.pet': 'ชุดสัตว์', // 动物装扮
    'tabNote.bike': 'รถแต่ละคันช่วยเอาตัวรอดหรือเก็บเหรียญ ทุกคันวิ่งเร็วเท่ากัน', // 摩托只加保命 / 捡钱，不加速度
    'tabNote.rider': 'ชุดเปลี่ยนเฉพาะรูปลักษณ์ของนักขี่', // 衣服纯外观，不加属性
    'tabNote.pet': 'ชุดจะปรากฏเมื่อสัตว์ร่วมทาง แตะชุดเดิมอีกครั้งเพื่อถอด', // 动物装扮纯外观；载着 / 骑着动物时能看到（再点一下脱掉）
    'shop.owned': 'มีแล้ว', // 已拥有
    'shop.inUse': '✓ ใช้อยู่', // ✔ 使用中
    'shop.equipped': '✓ ใช้อยู่', // ✅ 已装备
    'shop.wearing': '✓ สวมอยู่', // ✅ 穿着
    'shop.wearingPet': '✓ สวมอยู่', // ✅ 戴着
    'shop.price': '{n} เหรียญ', // {n} 金币
    'shop.notEnough': 'ขาดอีก {n} เหรียญ', // 金币不够，还差 {n}
    'shop.notEnoughTry': 'ขาดอีก {n} เหรียญ ลองดูก่อนได้', // 金币不够，还差 {n}（先试穿给你看）
    'shop.bought': 'ซื้อ{name}แล้ว!', // 买到了 {name}！
    'shop.tryOn': '🔒 กำลังลอง · ', // 🔒 试穿中 · 
    'shop.wearingNow': 'สวม{name}', // 穿着：{name}
    'shop.tryHint': 'แตะชุดเพื่อลองสวม', // 点下面的装扮试穿
    'shop.goalNext': 'คันถัดไป <b>{name}</b> · ขาดอีก {n} เหรียญ', // 下一辆：<b>{name}</b> 还差 {n}
    'shop.goalReady': 'มีเหรียญพอซื้อ<b>{name}</b>แล้ว', // 金币够买 <b>{name}</b> 了！
    // 购买确认框
    'buy.title': 'ยืนยันการซื้อ', // 确认购买
    'buy.question': 'ซื้อ{name} ราคา {price} เหรียญไหม?', // 花 {price} 金币买 {name}？
    'buy.after': 'หลังซื้อจะเหลือ {left} เหรียญ', // 买完剩 {left} 金币
    'buy.ok': 'ซื้อ', // 购买
    'buy.cancel': 'ยกเลิก', // 取消
    // ---- 暂停 ----
    'pause.title': 'พักเกม',
    'pause.resume': '▶ เล่นต่อ',
    'pause.quit': 'จบรอบนี้',
    'pause.stats': '{m} เมตร · {coins} เหรียญ · {zone}',
    // ---- 结算 ----
    'over.title': '🏁 จบรอบ',
    'over.newBest': '🏆 สถิติใหม่!',
    'over.why.gap': 'ตกหน้าผา',
    'over.why.obstacle': 'ชนหินใหญ่',
    'over.why.chaser': 'หินยักษ์ตามทัน',
    'over.why.quit': 'จบรอบเอง',
    'over.meters': 'เมตร',
    'over.runCoins': 'เหรียญรอบนี้',
    'over.wallet': 'เหรียญที่มี',
    'over.bestM': 'ไกลสุด (ม.)',
    'over.summary': 'รอบนี้ {coins} เหรียญ · มี {wallet} เหรียญ · ไกลสุด {best} ม.',
    'over.allBikes': 'มีมอเตอร์ไซค์ครบแล้ว!',
    'over.goalReady': 'ซื้อ<b>{name}</b>ได้แล้วที่โรงรถ',
    'over.goalNeed': 'อีก {n} เหรียญจะซื้อ<b>{name}</b>ได้',
    'over.revive': 'ดูโฆษณาเพื่อขี่ต่อ',
    'over.revived': 'ใช้สิทธิ์ขี่ต่อแล้ว',
    'over.quitNoRevive': 'จบรอบเองแล้ว',
    'over.double': 'รับเหรียญสองเท่า +{n}',
    'over.doubled': 'รับเหรียญสองเท่าแล้ว',
    'over.again': '↻ เล่นอีกครั้ง',
    'over.garage': 'กลับโรงรถ',
    'dailyTasks.title': 'ภารกิจวันนี้',
    'dailyTasks.claim': 'รับรางวัล',
    'dailyTasks.claimed': 'รับแล้ว',
    'dailyTasks.complete': 'สำเร็จ · {name}',
    'dailyTasks.runTitle': 'ผลงานรอบนี้',
    'dailyTasks.flips': 'ตีลังกา {n} ครั้งในรอบเดียว',
    'dailyTasks.distance': 'ขี่ {n} ม. ในรอบเดียว',
    'dailyTasks.coins': 'เก็บ {n} เหรียญ',
    'dailyTasks.cat': 'รับแมวขึ้นรถ',
    'dailyTasks.dog': 'รับสุนัขขึ้นรถ',
    'dailyTasks.eagle': 'รับอินทรีร่วมทาง',
    'dailyTasks.elephant': 'ขึ้นขี่ช้าง',
    'dailyTasks.perfect': 'ลงพื้นสวย ๆ {n} ครั้ง',
    'dailyTasks.gaps': 'โดดข้ามเหว {n} แห่ง',
    'trial.watch': 'ดูโฆษณา ลองขี่ 1 รอบ',
    'trial.used': 'วันนี้ลองแล้ว',
    'trial.adPlaying': 'กำลังเล่นโฆษณาจำลอง…',
    'trial.adCancel': 'ปิดก่อนจบ',
    'trial.notFinished': 'ดูโฆษณาจนจบเพื่อลองขี่',
    'trial.start': 'ลุยเลย!',
    'trial.bike': 'ลองขี่ {name}',
    'trial.goal': 'ชอบ{name}ไหม? ขาดอีก {n} เหรียญ',
    'trial.ready': 'ซื้อ{name}ได้แล้ว!',
    'trial.garage': 'ไปโรงรถ',
    'ad.playing': 'กำลังเล่นโฆษณาจำลอง…',
    'ad.notFinishedRevive': 'ดูโฆษณาจนจบเพื่อกลับมาขี่ต่อ',
    'ad.notFinishedDouble': 'ดูโฆษณาจนจบเพื่อรับเหรียญสองเท่า',
    // ---- 浏览器原型才有的说明文字 ----
    'proto.pageTitle': 'มอเตอร์ไซค์ป่า · Jungle Moto',
    'proto.h1': 'Jungle Moto · เกมต้นแบบ',
    'proto.note': 'เกมต้นแบบสำหรับลองเล่น ใช้กติกาเดียวกับเกมใน Cocos Creator',
    'proto.rotate': 'หมุนเครื่องเป็นแนวนอนเพื่อเล่นเต็มจอ',
    'proto.pauseBtn': 'พักเกม (P)',
    'proto.muteBtn': 'เสียงในเกม',
};
