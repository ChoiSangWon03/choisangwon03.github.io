/* 허브에서 밝은 화면을 고른 경우를 이어받는다. 'dark'는 적용하지 않아 인쇄(흰 배경)에 영향이 없다. */
try { if (localStorage.getItem('pfTheme') === 'light') document.documentElement.dataset.theme = 'light'; } catch (e) {}
