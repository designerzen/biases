/*


 <!-- <link rel="stylesheet" href="styles.css"/> -->
    
  <!-- Name of web application (only should be used if the website is used as an app) -->
  <meta name="application-name" content="Human Biases">

  <!-- Short description of the document (limit to 150 characters) -->
  <!-- This content *may* be used as a part of search engine results. -->
  <meta name="description" content="psychology, biases, cognition, realisation">

  <!-- Control the behavior of search engine crawling and indexing -->
  <meta name="robots" content="index,follow">
  <meta name="googlebot" content="index,follow">

  <meta name="google" content="nositelinkssearchbox">

  <link rel="author" href="humans.txt">
  <link rel="license" href="copyright.html">

  <meta property="fb:app_id" content="123456789">
  <meta property="og:url" content="https://example.com/page.html">
  <meta property="og:type" content="website">
  <meta property="og:title" content="Content Title">
  <meta property="og:image" content="https://example.com/image.jpg">
  <meta property="og:image:alt" content="A description of what is in the image (not a caption)">
  <meta property="og:description" content="Description Here">
  <meta property="og:site_name" content="Site Name">
  <meta property="og:locale" content="en_UK">

  <meta property="article:author" content="designerzen">

  <meta name="twitter:card" content="summary">
  <meta name="twitter:site" content="@site_account">
  <meta name="twitter:creator" content="@individual_account">
  <meta name="twitter:url" content="https://example.com/page.html">
  <meta name="twitter:title" content="Content Title">
  <meta name="twitter:description" content="Content description less than 200 characters">
  <meta name="twitter:image" content="https://example.com/image.jpg">
  <meta name="twitter:image:alt" content="A text description of the image conveying the essential nature of an image to users who are visually impaired. Maximum 420 characters.">


  <!-- Links to a JSON file that specifies "installation" credentials for the web applications -->
  <link rel="manifest" href="manifest.json">

  <!-- Launch Icon Title -->
  <meta name="apple-mobile-web-app-title" content="App Title">

  <!-- Enable standalone (full-screen) mode -->
  <meta name="apple-mobile-web-app-capable" content="yes">

  <!-- Status bar appearance (has no effect unless standalone mode is enabled) -->
  <meta name="apple-mobile-web-app-status-bar-style" content="black">

  <!-- iOS app deep linking
  <meta name="apple-itunes-app" content="app-id=APP-ID, app-argument=http/url-sample.com">
  <link rel="alternate" href="ios-app://APP-ID/http/url-sample.com"> -->



  <!-- Favicons -->
  <link rel="icon" type="image/png" sizes="32x32" href="/images/favicon-32x32.png">
  <link rel="icon" type="image/png" sizes="16x16" href="/images/favicon-16x16.png">
  <!-- Launch Screen Image -->
  <link rel="apple-touch-startup-image" href="/images/cognition.png">
  <!-- Launch Icon (180x180px or larger) -->
  <link rel="apple-touch-icon" sizes="180x180" href="/images/apple-touch-icon.png">
  <!-- Safari Pinned Tab Icon -->
  <link rel="mask-icon" href="/images/safari-pinned-tab.svg" color="#9a6060">
  <!-- Windows Tiles -->
  <meta name="msapplication-TileColor" content="#9a6060">
  <!-- Theme Color for Chrome, Firefox OS and Opera -->
  <meta name="theme-color" content="#9a6060">

  <!-- Add to home screen. More info: https://developer.chrome.com/multidevice/android/installtohomescreen -->
<meta name="mobile-web-app-capable" content="yes">
  
  <!-- Android app deep linking
  <meta name="google-play-app" content="app-id=package-name">
  <link rel="alternate" href="android-app://package-name/http/url-sample.com">
  -->

  <!-- 
    Google Chrome store
    <link rel="chrome-webstore-item" href="https://chrome.google.com/webstore/detail/APP_ID"> -->
  

  <!-- TODO: Service worker saves settings and state  -->
  <!-- <script>
    if ("serviceWorker" in navigator) 
    {
      navigator.serviceWorker
        .register("/service-worker.js")
        .then(serviceWorker => {
          console.log("Service Worker registered: ", serviceWorker);
        })
        .catch(error => {
          console.error("Error registering the Service Worker: ", error);
        });
    }

  </script> -->

  */

// Be sure to increment this every build to force refresh
const VERSION = "v1"

self.addEventListener('install', function(event) {
  event.waitUntil(
    // don't tell me I have to write these out every time??
    // FIXED : See data.js and where it saves the list
    caches.open(VERSION).then( cache => cache.addAll([
        // app files...
        '/cognition.css',
        '/data/cognition.json',
        '/pwa.html',
        '/data/',
        '/images/',
        '/sw-test/index.html',
        '/sw-test/style.css',
        '/sw-test/app.js',
        '/sw-test/image-list.js',
        '/sw-test/star-wars-logo.jpg',
        '/sw-test/gallery/bountyHunters.jpg',
        '/sw-test/gallery/myLittleVader.jpg',
        '/sw-test/gallery/snowTroopers.jpg'
      ])
    )
  )
})

self.addEventListener('fetch', event => {
  event.respondWith(

    caches.match(event.request).then( response => {
      // caches.match() always resolves
      // but in case of success response will have value
      if (response !== undefined) 
      {
        return response;

      } else {

        return fetch(event.request).then( response => {

          // response may be used only once
          // we need to save clone to put one copy in cache
          // and serve second one
          const responseClone = response.clone()

          // now cache this file for use next time
          caches.open(VERSION).then(function (cache) {
            cache.put(event.request, responseClone)
          })

          return response

        }).catch( error => {

          // return any fallback?
          return caches.match('/sw-test/gallery/myLittleVader.jpg')
        })
      }
    }
  ))

})