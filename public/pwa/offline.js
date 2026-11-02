/* global document, window, location */
document.getElementById('retry').addEventListener('click', () => {
  // The service worker serves this document at the original URL, including its PIN/room.
  if (location.pathname === '/offline.html') location.assign('/')
  else location.reload()
})
window.addEventListener('online', () => {
  document.getElementById('connection-status').textContent = 'Koneksi terdeteksi. Tekan Coba lagi untuk melanjutkan.'
})
