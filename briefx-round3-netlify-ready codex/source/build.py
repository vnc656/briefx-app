# Builds index.html: the current briefX app with the cloud panel script added before the closing body tag.
src = open('source/app-src.html', encoding='utf-8').read()
part = open('source/cloud.part.html', encoding='utf-8').read()
i = src.rfind('</body>')
out = src[:i] + part + '\n' + src[i:]
open('index.html', 'w', encoding='utf-8').write(out)
print('built index.html', len(out))
