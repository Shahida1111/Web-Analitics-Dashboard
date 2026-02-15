(function () {
  // Generate or retrieve a session ID
  function getSessionId() {
    if (!sessionStorage.getItem('analytics_session_id')) {
      let id;
      if (crypto && crypto.randomUUID) {
        id = crypto.randomUUID(); // Modern browsers
      } else {
        // Fallback for older browsers
        id = 'xxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
          const r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
          return v.toString(16);
        });
      }
      sessionStorage.setItem('analytics_session_id', id);
    }
    return sessionStorage.getItem('analytics_session_id');
  }

  const sessionId = getSessionId();
  let pageEnterTime = Date.now();
  let currentPage = getCurrentPage();
  let lastPage = currentPage;

  function getMetadata() {
    return {
      browser: navigator.userAgent,
      country: "LK",
      session_id: sessionId
    };
  }

  function sendEvent(data) {
    fetch("http://localhost:1995/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    }).catch(err => console.error('Event send failed', err));
  }

  function trackPageView(page) {
    lastPage = currentPage;
    currentPage = page;
    pageEnterTime = Date.now();

    sendEvent({
      timestamp: new Date().toISOString(),
      event_type: "page_view",
      page_url: page,
      product: window.analyticsConfig.product,
      user_id: window.analyticsConfig.user_id,
      metadata: getMetadata()
    });
  }

  function trackPageDuration() {
    const duration = (Date.now() - pageEnterTime) / 1000;
    sendEvent({
      timestamp: new Date().toISOString(),
      event_type: "page_duration",
      page_url: lastPage,
      product: window.analyticsConfig.product,
      user_id: window.analyticsConfig.user_id,
      metadata: { ...getMetadata(), duration }
    });
  }

  function getCurrentPage() {
    let path = window.location.pathname + window.location.search + window.location.hash;
    let segments = path.split("/");
    return segments[segments.length - 1] || "home";
  }

  // Initial load
  trackPageView(currentPage);

  // Patch SPA navigation
  const pushState = history.pushState;
  history.pushState = function () {
    pushState.apply(history, arguments);
    window.dispatchEvent(new Event("locationchange"));
  };
  window.addEventListener("popstate", () => window.dispatchEvent(new Event("locationchange")));

  window.addEventListener("locationchange", () => {
    trackPageDuration();             // record previous page duration
    trackPageView(getCurrentPage()); // start new page
  });

  // Track clicks
  // document.addEventListener("click", (e) => {
  //   sendEvent({
  //     timestamp: new Date().toISOString(),
  //     event_type: "click",
  //     page_url: currentPage,
  //     product: window.analyticsConfig.product,
  //     user_id: window.analyticsConfig.user_id,
  //     metadata: {
  //       ...getMetadata(),
  //       tag: e.target.tagName,
  //       id: e.target.id || null,
  //       classes: e.target.className || null
  //     }
  //   });
  // });

  // Track clicks
document.addEventListener("click", (e) => {
  // Use the event target itself to get the basic element metadata
  const clickedElement = e.target;
  
  // Find the closest element that has the custom analytics attribute
  const targetWithAnalytics = clickedElement.closest('[data-analytics-event]');

  // Determine the event type:
  // Use the custom attribute value if found, otherwise default to "click"
  const eventType = targetWithAnalytics
    ? targetWithAnalytics.getAttribute('data-analytics-event')
    : "click"; 
    
  // --- Metadata to always include for ANY click event ---
  const clickMetadata = {
    // We always include the basic details of the element that was directly clicked (e.target)
    tag: clickedElement.tagName,
    id: clickedElement.id || null,
    classes: clickedElement.className || null
  };

  sendEvent({
    timestamp: new Date().toISOString(),
    event_type: eventType, // This can be "quote_click", "policy_click", or "click"
    page_url: currentPage,
    product: window.analyticsConfig.product,
    user_id: window.analyticsConfig.user_id,
    metadata: {
      ...getMetadata(), // browser, country, session_id
      ...clickMetadata  // tag, id, classes
    }
  });
});

  // Track final duration on unload
  window.addEventListener("beforeunload", trackPageDuration);

})();
