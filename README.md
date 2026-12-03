# 极简卡片风前端 · Minimal Card Companion

一套极简的 AI 伴侣前端：浅灰底、白卡片、一点橙。纯 HTML / CSS / JS，不用装依赖、不用打包，双击就能看。

- **用暗号开门**：随手画个图案，画两遍他就记住；以后画给他看，像六成就开。
- **他也画给你看**：心潮念是他此刻的心情画成的一笔，哪股劲儿强，纹路就往哪边推开，跟着他的心跳荡。
- **聊天**：思考、工具、双向语音条、照片、文件、长按菜单、按住说话、语音通话。字一个一个流出来。
- **三种接法**：演示、浏览器直连 API（Claude / OpenAI 兼容 / DeepSeek）、你自己的后端（tmux 里的 Claude Code / Codex）。每个窗口各选各的。
- **工作机**：审批卡、选项卡、斜杠命令，随时接一个新窗口。
- **一起用的**：日历和他的日记、世界书、两个人的相册。
- 名字、头像、颜色在设置里换。里面的内容全是演示，「设置 → 数据」一键清掉就能正式用。

<table>
<tr>
<td><img src="previews/01-暗号.png" width="190"></td>
<td><img src="previews/02-首页.png" width="190"></td>
<td><img src="previews/03-聊天.png" width="190"></td>
<td><img src="previews/30-心潮念.png" width="190"></td>
</tr>
<tr>
<td><img src="previews/09-工作机-审批卡.png" width="190"></td>
<td><img src="previews/07-语音通话.png" width="190"></td>
<td><img src="previews/14-日历.png" width="190"></td>
<td><img src="previews/20-相册.png" width="190"></td>
</tr>
<tr>
<td><img src="previews/17-世界书.png" width="190"></td>
<td><img src="previews/08-聊天列表.png" width="190"></td>
<td><img src="previews/13-窗口设置.png" width="190"></td>
<td><img src="previews/22-设置.png" width="190"></td>
</tr>
</table>

## 跑起来

下载，双击 `index.html`。想放到手机上，把整个文件夹传到任意静态网站（要 https），再「添加到主屏幕」。

想让他真的回话：聊天页右上角齿轮 → 直连 API → 填 Key → 测一下。Key 只存在你自己的浏览器里。

接后端看 [接入说明.md](接入说明.md)。

## 想改哪里

| 想改 | 在哪 |
|---|---|
| 颜色、圆角、字体 | `css/tokens.css` |
| 演示内容 | `js/mock.js` |
| 接口 | `js/api.js` |
| 某一页 | `js/pages/` 和 `css/` 里同名的文件 |

## 搭着用

- [心潮念](https://github.com/tianyupaipai-cmd/xinchao-nian)：他的情绪、驱力和梦
- [PaiVoice](https://github.com/tianyupaipai-cmd/pai-voice)：真的语音通话

## 协议

[CC BY-NC 4.0](LICENSE)：可以自己用、自己改、分享，注明出处，不能商用。`assets/crab/` 里的小形象是用 Clawd 的开源仓库生成的，按原仓库的授权。
