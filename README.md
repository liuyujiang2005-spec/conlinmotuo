# 丛林摩托 / Jungle Moto / มอเตอร์ไซค์ป่า

清迈丛林无尽跑酷，玩法跟滑雪大冒险一致，TikTok Minis（泰国）用。
设计锁定版见 [计划书.md](计划书.md)。

> 状态：代码第一版（2026-11-30）。Cocos 工程骨架 + 可玩的浏览器原型。
> 原型只是用来试手感，**不是** TikTok 上线包。上线必须用 Cocos 导出原生包。

## 目录

```
.
├── 计划书.md                  # 锁定设计（不要删）
├── package.json               # Cocos Creator 3.8 工程
├── tsconfig.json
├── assets/
│   └── scripts/
│       ├── config.ts          # 全部锁定常量（速度/动物/摩托/换装/追兵）
│       ├── core.ts            # 纯逻辑：难度、随机地图、追兵、金币（可单独测试）
│       ├── Player.ts          # 主角：跳 / 翻跟头 / 判定框比画面小
│       ├── Chaser.ts          # 追兵巨石：贴近 / 拉回 / 碾过去结束动画
│       ├── MapGenerator.ts    # 随机地图：预制段 + 随机拼接
│       ├── GameManager.ts     # 主循环：距离/金币/复活/结算
│       ├── Animals.ts         # 动物坐骑效果
│       ├── Motorcycles.ts     # 摩托解锁（不加速度）
│       ├── Cosmetics.ts       # 换装（纯外观，不加属性）
│       ├── SaveData.ts        # 存档（金币/摩托/换装）
│       └── TikTokMinis.ts     # Mini Games SDK 封装（登录/广告）
├── prototype/
│   └── index.html             # 浏览器可玩原型（单文件，打开就能玩）
└── tests/
    └── core.test.mjs          # core.ts 逻辑测试（node --test）
```

## 锁定规则（改代码前先看）

- 断崖宽度全程固定，不加宽；难度只靠加速（0–500m ×1.0，500–1500m ×1.2，1500–3000m ×1.44，3000m+ ×1.7）。
- 道具/动物/摩托都不加速度。加速类道具已砍掉。
- 追兵巨石：绊一下贴近，跑顺一会儿又拉远（可拉回）；追上才结束。
- 结束动画：巨石碾过去 + 尘土 + 屏幕震动，再跳结算。
- 动物：猫二段跳、狗挡一次、老鹰飞 5 秒、大象慢坦克（只撞小石头/小树，断崖照样掉）。
- 摩托：1 破旧（无属性）、2 丛林绿 500（跳高）、3 泰式花纹 1500（开局护盾）、4 金色 3000（磁铁）、5 黑金 8000（三样弱化版）。
- 换装纯外观，不加属性。

## 在 Cocos Creator 里打开（上线用的工程）

1. 装 Cocos Creator **3.8.x**（TikTok 官方指南对应版本）。
2. Creator → 打开项目 → 选这个仓库根目录（`package.json` 所在目录）。
3. 第一次打开 Creator 会生成 `library/`、`local/`、`temp/`（已在 `.gitignore` 里，不用提交）。
4. 新建场景 `assets/scenes/Main.scene`，按下面的节点树搭（脚本都已写好，只需挂上去）：

| 节点 | 组件 / 说明 |
| --- | --- |
| Canvas | Canvas + Widget（全屏） |
| Canvas/GameManager | `GameManager.ts`，把下面节点拖进对应属性栏 |
| Canvas/Player | `Player.ts`，子节点 `visual` 放主角美术 |
| Canvas/Chaser | `Chaser.ts`，子节点 `boulder`（巨石）、`dust`（尘土） |
| Canvas/Map | `MapGenerator.ts` |
| Canvas/HUD | 三个 Label：距离、🪙 金币、🪨 追兵距离 |
| Canvas/Camera | 主相机节点，拖进 GameManager 的 `cameraNode` |

5. 点 Creator 顶部 ▶ 预览运行。点一下跳，按住 150ms 以上松手 = 空中翻跟头。
6. 类型检查：`npm install && npm run typecheck`（只检查 `assets/scripts`，不依赖 Creator 安装）。

> 说明：仓库里没有手写 `.scene` 文件——Creator 的场景是编辑器序列化格式，手写容易打不开。
> 按上表在编辑器里搭一次（约 5 分钟），保存后场景文件自然就有了。

## 导出 TikTok Minis 包

1. 先在 TikTok 开发者后台建好小游戏，拿到 AppID；广告位建好后把 ID 填进
   `GameManager.ts` 的 `rewardedAdUnitId`（激励视频：复活 / 金币翻倍用）。
2. Creator → 构建发布 → 选 TikTok 小游戏平台（用 Cocos 自带 TikTok 构建支持），
   按 [TikTok 官方文档](https://developers.tiktok.com/docs/en/mini-games-technical-overview) 走。
3. 检查清单：
   - 原生包解压后 **≤ 30MB**（Unity 指南另写 60MB，按 30MB 做最保险）。
   - 必须接 TikTok Login（`TikTokMinis.ts` 已封装，`TTMinis.game`）。
   - 游戏能用英文过审；泰语做本地化。
   - 在 DevTool 和真机 TikTok App 里都验证过。
   - 不能直接传 HTML / 网页包 / HTML ZIP（2026-08-28 起 HTML 已停接）。

## 浏览器原型（试手感用）

直接用浏览器打开 `prototype/index.html` 就能玩（双击或 `npx serve prototype`）：

- 点一下 / 空格：跳；按住 150ms 以上松手：空中翻跟头（干净落地 +1 金币）。
- 动物、摩托、换装都在开始界面的车库里，金币存在浏览器本地。
- 复活按钮是模拟广告（原型里没有真广告），每局 1 次。
- 原型和 Cocos 工程用同一套规则（同一份 `计划书.md`、同一个存档 key
  `jungle-moto-save-v1`），手感以原型为准调数值。

## 还没做完的事

- 美术是占位符（原型用色块 + emoji，Cocos 工程里 `visual` / `boulder` / `dust`
  节点等真实美术替换）：主角、摩托、丛林背景、动物、巨石、尘土。
- 音效 / 音乐：没有。
- TikTok Login、激励视频、插屏广告：代码已封装好接口，但要接真实的开发者账号
  和广告位 ID 才能在真机上跑通。
- 公司注册：还没开始。没有公司就过不了 TikTok 企业验证和行业资质，
  这是发布前必须解决的第一道坎。
- 数值（摩托价格、金币产出、追兵贴近/拉远速度）是暂定，按实测再调。
