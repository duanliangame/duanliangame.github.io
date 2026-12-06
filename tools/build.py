"""《断链》源码拼装：src/ 里的分段 ⇄ 单文件 index.html。

发布、安卓安装包、热更新、旧网址那份副本都只认一个 index.html，所以产物保持单文件；
平时改 src/ 里的小文件，跑一下这个脚本拼回去。只用 Python 标准库，不是打包工具，不改任何代码。

用法（仓库根目录）：
  python tools/build.py          从 src/ 拼出 index.html（改了 src/ 之后跑）
  python tools/build.py split    从 index.html 写回 src/（直接改了 index.html 之后跑）
  python tools/build.py check    两边不一致就报错退出（CI 和提交前用）

index.html 里每一段用一对标记圈起来（标记本身是注释，不影响运行）：
  CSS / JS：/*@src js/090-fighter.js*/ … /*@end*/
  HTML：    <!--@src html/body.html--> … <!--@end-->
标记之外的部分（<head> 里的加载器、<script> 外壳等）在 src/shell.html。
"""
import io
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = os.path.join(ROOT, 'index.html')
SRC = os.path.join(ROOT, 'src')
SHELL = os.path.join(SRC, 'shell.html')
PARTS = ('css', 'html', 'js')
BEGIN = re.compile(r'^(?:/\*@src (\S+)\*/|<!--@src (\S+)-->)$')
END = re.compile(r'^(?:/\*@end\*/|<!--@end-->)$')


def read(path):
    with io.open(path, encoding='utf-8', newline='') as f:
        return f.read().replace('\r\n', '\n')


def write(path, text, crlf=False):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = text.replace('\n', '\r\n') if crlf else text
    try:
        with io.open(path, encoding='utf-8', newline='') as f:
            if f.read() == data:
                return False
    except FileNotFoundError:
        pass
    with io.open(path, 'w', encoding='utf-8', newline='') as f:
        f.write(data)
    return True


def fail(msg):
    print('build.py：' + msg, file=sys.stderr)
    sys.exit(1)


def parse(text, where):
    """拆成外壳（段内容清空）和 [(路径, 内容)]。内容以换行结尾，空段是空字符串。"""
    shell, segs, cur, buf = [], [], None, []
    for no, line in enumerate(text.split('\n'), 1):
        b, e = BEGIN.match(line), END.match(line)
        if cur is None:
            if e:
                fail(f'{where} 第 {no} 行：多出来的 @end')
            shell.append(line)
            if b:
                cur, buf = b.group(1) or b.group(2), []
                if not cur.startswith(tuple(p + '/' for p in PARTS)) or '..' in cur:
                    fail(f'{where} 第 {no} 行：段路径要放在 {"/".join(PARTS)} 下面：{cur}')
        elif b:
            fail(f'{where} 第 {no} 行：{cur} 还没写 @end 就开始了下一段')
        elif e:
            segs.append((cur, '\n'.join(buf) + '\n' if buf else ''))
            shell.append(line)
            cur = None
        else:
            buf.append(line)
    if cur is not None:
        fail(f'{where}：{cur} 没有 @end')
    paths = [p for p, _ in segs]
    dup = {p for p in paths if paths.count(p) > 1}
    if dup:
        fail(f'{where}：同一段出现了两次：{", ".join(sorted(dup))}')
    return '\n'.join(shell), segs


def assemble(shell):
    """外壳 + src/ 里的段 → index.html 全文。"""
    out, need = [], []
    for line in shell.split('\n'):
        out.append(line)
        b = BEGIN.match(line)
        if b:
            path = b.group(1) or b.group(2)
            need.append(path)
            full = os.path.join(SRC, path)
            if not os.path.isfile(full):
                fail(f'src/{path} 不存在（shell.html 里有这一段）')
            body = read(full)
            if body:
                out.extend((body[:-1] if body.endswith('\n') else body).split('\n'))
    return '\n'.join(out), need


def on_disk():
    found = set()
    for part in PARTS:
        base = os.path.join(SRC, part)
        for dirpath, _, files in os.walk(base):
            for name in files:
                found.add(os.path.relpath(os.path.join(dirpath, name), SRC).replace(os.sep, '/'))
    return found


def crlf_of(path):
    try:
        with io.open(path, encoding='utf-8', newline='') as f:
            return '\r\n' in f.read(4096)
    except FileNotFoundError:
        return False


def build():
    shell = read(SHELL)
    parse(shell, 'src/shell.html')
    text, need = assemble(shell)
    orphans = sorted(on_disk() - set(need))
    if orphans:
        fail('这些文件没有登记在 src/shell.html 里（新文件要在 shell.html 加一对标记）：' + '、'.join(orphans))
    changed = write(INDEX, text, crlf_of(INDEX))
    print(f'index.html {"已更新" if changed else "没有变化"}（{len(need)} 段）')


def split():
    shell, segs = parse(read(INDEX), 'index.html')
    n = sum(write(os.path.join(SRC, p), body) for p, body in segs)
    n += write(SHELL, shell)
    stale = sorted(on_disk() - {p for p, _ in segs})
    for p in stale:
        os.remove(os.path.join(SRC, p))
    print(f'src/ 写回 {n} 个文件' + (f'，删掉 {len(stale)} 个已不在 index.html 里的：{"、".join(stale)}' if stale else ''))


def check():
    shell = read(SHELL)
    parse(shell, 'src/shell.html')
    text, need = assemble(shell)
    orphans = sorted(on_disk() - set(need))
    idx = read(INDEX)
    if text != idx:
        a, b = text.split('\n'), idx.split('\n')
        no = next((i for i, (x, y) in enumerate(zip(a, b)) if x != y), min(len(a), len(b)))
        fail(f'index.html 和 src/ 不一致（第 {no + 1} 行起）。改了 src/ 就跑 python tools/build.py；直接改了 index.html 就跑 python tools/build.py split')
    if orphans:
        fail('这些文件没有登记在 src/shell.html 里：' + '、'.join(orphans))
    print(f'一致：index.html = src/（{len(need)} 段）')


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'build'
    {'build': build, 'split': split, 'check': check}.get(cmd, lambda: fail(f'不认识的命令 {cmd}（build / split / check）'))()
