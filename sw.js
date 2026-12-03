/* 只管通知：手机上弹通知要靠它；点通知回到 App。不做离线缓存 */
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(c => c[0] ? c[0].focus() : clients.openWindow('./index.html')));
});
