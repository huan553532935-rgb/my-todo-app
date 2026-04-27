# my-todo-app

极简待办应用 · Next.js 15 + TypeScript + Tailwind CSS + shadcn/ui

## 功能

- 添加待办事项（回车或点击「添加」）
- 标记完成 / 未完成
- 删除单条事项
- 「全部 / 进行中 / 已完成」筛选
- 一键清除已完成
- 数据自动持久化到浏览器 localStorage

## 环境要求

- Node.js ≥ 20（当前机器未检测到 Node，请先安装）
  - macOS 推荐：`brew install node`
  - 或使用 nvm：`curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash && nvm install 20`

## 启动

```bash
cd my-todo-app
npm install
npm run dev
```

打开 http://localhost:3000 查看。

## 脚本

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 启动开发服务器 |
| `npm run build` | 构建生产版本 |
| `npm run start` | 运行已构建的生产版本 |
| `npm run lint` | ESLint 检查 |
| `npm run typecheck` | TypeScript 类型检查 |

## 部署到 Vercel

> 推荐方式：通过 Vercel 官网导入 GitHub 仓库，全程 GUI，约 3 分钟完成。

### 方式一：Vercel Dashboard（推荐）

1. 将项目推送到 GitHub：
   ```bash
   git init
   git add .
   git commit -m "chore: initial commit"
   # 在 GitHub 创建仓库后执行：
   git remote add origin https://github.com/<你的用户名>/my-todo-app.git
   git push -u origin main
   ```
2. 打开 [vercel.com](https://vercel.com) → 登录（可用 GitHub 账号）
3. 点击 **Add New → Project** → 选择刚推送的仓库
4. Vercel 自动识别 Next.js，无需修改任何配置 → 点击 **Deploy**
5. 部署完成后获得形如 `https://my-todo-app-xxx.vercel.app` 的公网地址

### 方式二：Vercel CLI

```bash
# 安装 CLI（全局一次即可）
npm i -g vercel

# 在项目目录执行
cd my-todo-app
vercel

# 按提示登录并确认配置，首次部署完成后可用以下命令更新：
vercel --prod
```

### 部署前检查清单

- [ ] 本地 `npm run build` 无报错
- [ ] 本地 `npm run lint` 无 error
- [ ] 本地 `npm run typecheck` 无 error
- [ ] `.env*` 文件**未**被 `git add`（本项目暂无 env，忽略此项）
- [ ] `node_modules/` 和 `.next/` 已在 `.gitignore` 中（已确认 ✅）

### 注意事项

| 事项 | 说明 |
|------|------|
| 数据持久化 | 数据存于用户浏览器 `localStorage`，换浏览器/设备数据不共享 |
| 免费额度 | Vercel Hobby 计划每月 100 GB 带宽，个人项目完全足够 |
| 自动部署 | 关联 GitHub 后，每次 `git push main` 自动触发重新部署 |
| 预览部署 | 每个 PR/分支自动生成独立预览链接，方便测试 |
| Node 版本 | `package.json` 的 `engines.node >=20` 已告知 Vercel 使用 Node 20 |

## 项目结构

```
my-todo-app/
├── app/
│   ├── globals.css         # Tailwind + shadcn 主题变量
│   ├── layout.tsx          # 根布局
│   └── page.tsx            # 首页
├── components/
│   ├── ui/                 # shadcn 原子组件 (button/input/checkbox/card)
│   └── todo-app.tsx        # 待办主组件
├── hooks/
│   └── use-local-storage.ts# localStorage 持久化 hook
├── lib/
│   ├── types.ts            # Todo 类型
│   └── utils.ts            # cn() 工具
├── components.json         # shadcn 配置
├── tailwind.config.ts
├── tsconfig.json
└── package.json
```
