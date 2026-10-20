import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";

import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
)

setTimeout(() => {
  const script = document.createElement('script')

  script.src = '/assets/js/main.js'

  script.onload = () => {
    // Hapus preloader
    const preloader = document.getElementById('preloader')

    if (preloader) {
      preloader.remove()
    }

    // Jalankan AOS karena event window.load
    // sudah terjadi sebelum main.js dimuat
    if (window.AOS) {
      window.AOS.init({
        duration: 600,
        easing: 'ease-in-out',
        once: true,
        mirror: false
      })

      window.AOS.refresh()
    }
  }

  document.body.appendChild(script)
}, 100)