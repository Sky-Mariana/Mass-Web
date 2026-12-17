# Mass 产品侧客户端

独立工程位于 `Mass-Web/mass-client`，资料保留在上级 `dev-resource`。技术栈为 Electron、Vue 3、TypeScript、Element Plus、Pinia、Vue Router。

业务数据全部来自后端；登录页没有演示账号入口，没有本地模拟服务或连接失败后回退的测试数据。

## 启动及后端配置

需要 Node.js 22.12 及以上。当前机器可先使用工程内本地运行时：

```sh
cd mass-client
export PATH="$PWD/.tools/node-v22.24.0-darwin-arm64/bin:$PATH"
```

复制 `.env.example` 为 `.env.local`，填写真实后端地址后重新启动：

```dotenv
MASS_API_BASE_URL=http://127.0.0.1:8080/api/v1
MASS_TRUSTED_LINK_HOSTS=your-company.feishu.cn,docs.your-company.com
```

以上只说明格式，不代表该地址已有后端。正式服务使用 HTTPS；HTTP 仅允许本机回环地址。不要把账号密码或 Token 写入环境文件。

```sh
npm install
npm run dev       # Electron
npm run dev:web   # Web 开发，127.0.0.1:5173
npm run build:web
npm run preview   # Web 生产预览，127.0.0.1:4173
```

Electron 在主进程请求 API；浏览器通过同源 `/api/v1` 代理访问相同后端，Vite 开发和预览都读取 `.env.local`。生产 Web 部署需配置相同路径的反向代理。代理选项参考 [Vite 官方说明](https://vite.dev/config/preview-options.html#preview-proxy)。

未配置或无法连接后端时显示连接错误，不生成业务记录。测试账号、角色、需求和通知由后端测试环境提供。

接口适配集中在 `src/shared/adapters.ts`：用户的 `userId/displayName/roles` 映射到页面用户模型；工作台按后端状态计数合并评审数量；产线使用 `lineName/leaderUserId`。缺失必要字段会提示明确的接口错误，不直接用未校验的响应渲染页面。后端未提供负责人姓名、账号或超时数量时不伪造对应信息。

## 消息恢复

登录、有效会话恢复、Electron WebSocket 重连、网络恢复、页面回到前台时补查未读；已登录期间每 30 秒补查。消息与已读状态由后端保存。登录合并提示，当前会话内对重连和轮询提示去重，下次登录仍提示尚未读的消息。

完整字段、时序、持久化职责和验收步骤见 [通知前后端对接约定](docs/通知前后端对接约定.md)。

Electron 使用 WSS + 握手 Authorization、心跳、退避重连和原生通知。浏览器目前使用 REST 补查，凭证只保存在内存，不将长期 Token 放进 WebSocket URL；浏览器实时推送需另外约定 Cookie 或短期连接票据。后端未提供 Cookie 会话时，浏览器刷新需重新登录。

## 功能与目录

已实现按角色工作台、需求搜索筛选和分页、提报与详情、多标签表单保留、审批与批量结果、驳回重提、多轮评审、加急冷却、消息已读、主题和客户端偏好。状态、可执行操作和统计均以后端返回为准。

登录页与工作空间共用窗口标题栏，可按住顶部品牌区或空白区域拖动窗口。macOS 使用原生红黄绿按钮并预留位置；Windows 提供最小化、最大化/还原、关闭按钮，按钮区不会触发拖动。实现遵循 [Electron 拖动区域规则](https://www.electronjs.org/docs/latest/tutorial/custom-window-interactions)。表单、列表及正文仍可正常点击和选择文字。

```text
src/main/          Electron 请求、凭证、窗口、托盘、WSS
src/preload/       受控 IPC
src/shared/        DTO、接口映射、序列化、通知提示去重
src/renderer/src/  页面、组件、Pinia、浏览器真实接口适配
config/           Web 后端代理
tests/            前端逻辑、登录界面检查、真实后端集成入口
docs/             后端对接约定
```

## 验证及发行

```sh
npm run typecheck
npm test
npm run test:e2e
npm run build
npm run test:desktop
npm run build:web
npm run pack
npm run dist
npm run format
```

真实后端登录检查通过 `MASS_E2E_USERNAME` 和 `MASS_E2E_PASSWORD` 提供测试账号；没有配置时明确跳过真实登录检查，不伪造业务接口响应。请只使用授权的后端测试环境。

当前后端 URL、OpenAPI 和测试账号尚待提供；真实消息落库、投递重试及业务接口仍需联调。Windows 发行需在目标系统验证，正式安装包需公司签名和 macOS 公证。electron-builder 的构建依赖仍有中等级安全公告，需随上游升级继续处理。
