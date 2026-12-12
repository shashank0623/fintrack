
import { useState, useEffect } from "react";

import { useRegisterSW } from "virtual:pwa-register/react";

import {
  Wifi,
  WifiOff,
  Download,
  Smartphone,
  RefreshCw,
  ShieldCheck,
  X,
  Share,
  CheckCircle
} from "lucide-react";

import "./PWAControls.css";

export default function PWAControls() {

  const [online, setOnline] = useState(
    navigator.onLine
  );

  const [installPrompt, setInstallPrompt] =
    useState(null);

  const [installed, setInstalled] = useState(
    window.matchMedia(
      "(display-mode: standalone)"
    ).matches ||
    navigator.standalone === true
  );

  const [showInstructions, setShowInstructions] =
    useState(false);

  const [message, setMessage] = useState("");

  const [registrationError, setRegistrationError] =
    useState("");

  const [updating, setUpdating] = useState(false);

  const isIOS = /iPad|iPhone|iPod/.test(
    navigator.userAgent
  ) || (
    navigator.platform === "MacIntel" &&
    navigator.maxTouchPoints > 1
  );

  // Register the generated service worker.

  const {
    offlineReady: [
      offlineReady,
      setOfflineReady
    ],

    needRefresh: [
      needRefresh,
      setNeedRefresh
    ],

    updateServiceWorker

  } = useRegisterSW({

    onRegisteredSW(swUrl, registration) {

      console.log(
        "FinTrack service worker registered:",
        swUrl
      );

      if (registration && navigator.onLine) {
        registration.update().catch(console.warn);
      }

    },

    onRegisterError(error) {

      console.error(
        "Service worker registration failed:",
        error
      );

      setRegistrationError(
        "Offline setup failed. Try refreshing the app."
      );

    }

  });

  // Track network and installation status.

  useEffect(() => {

    const handleOnline = () => {
      setOnline(true);

      navigator.serviceWorker
        ?.getRegistration()
        .then(registration => registration?.update())
        .catch(console.warn);
    };

    const handleOffline = () => {
      setOnline(false);
    };

    const handleInstallPrompt = event => {
      event.preventDefault();
      setInstallPrompt(event);
    };

    const handleInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
      setShowInstructions(false);
      setMessage("FinTrack installed successfully.");
    };

    const displayMode = window.matchMedia(
      "(display-mode: standalone)"
    );

    const handleDisplayMode = event => {
      setInstalled(
        event.matches ||
        navigator.standalone === true
      );
    };

    window.addEventListener(
      "online",
      handleOnline
    );

    window.addEventListener(
      "offline",
      handleOffline
    );

    window.addEventListener(
      "beforeinstallprompt",
      handleInstallPrompt
    );

    window.addEventListener(
      "appinstalled",
      handleInstalled
    );

    displayMode.addEventListener(
      "change",
      handleDisplayMode
    );

    return () => {

      window.removeEventListener(
        "online",
        handleOnline
      );

      window.removeEventListener(
        "offline",
        handleOffline
      );

      window.removeEventListener(
        "beforeinstallprompt",
        handleInstallPrompt
      );

      window.removeEventListener(
        "appinstalled",
        handleInstalled
      );

      displayMode.removeEventListener(
        "change",
        handleDisplayMode
      );

    };

  }, []);

  // Trigger the browser installation prompt.

  async function installApp() {

    setMessage("");

    if (!installPrompt) {
      setShowInstructions(true);
      return;
    }

    try {

      await installPrompt.prompt();

      const result =
        await installPrompt.userChoice;

      if (result.outcome === "accepted") {
        setMessage("Installation accepted.");
      } else {
        setMessage("Installation cancelled.");
      }

    } catch (error) {

      setShowInstructions(true);

    } finally {

      setInstallPrompt(null);

    }

  }

  // Apply a new application version.

  async function updateApp() {

    const confirmed = window.confirm(
      "Update FinTrack now? The app will reload. " +
      "Save any unfinished forms before continuing."
    );

    if (!confirmed) return;

    setUpdating(true);

    try {

      await updateServiceWorker(true);

    } catch (error) {

      setMessage(
        "Update failed. Please try again."
      );

      setUpdating(false);

    }

  }

  return (

    <>

      <div className="pwa-controls">

        <div
          className={`network-status ${
            online ? "network-online" : "network-offline"
          }`}
          title={
            online
              ? "Network connection available"
              : "No network connection detected"
          }
        >

          {online
            ? <Wifi size={15} />
            : <WifiOff size={15} />
          }

          <span>
            {online ? "Online" : "Offline"}
          </span>

        </div>

        {!installed && (

          <button
            className="pwa-install-button"
            onClick={installApp}
            title="Install FinTrack"
            aria-label="Install FinTrack"
          >

            <Download size={17} />

            <span>Install</span>

          </button>

        )}

        {installed && (

          <div
            className="pwa-installed"
            title="Running as an installed app"
          >

            <CheckCircle size={17} />

            <span>Installed</span>

          </div>

        )}

      </div>

      {!online && (

        <div className="pwa-offline-banner">

          <WifiOff size={18} />

          <div>

            <strong>You are offline</strong>

            <p>
              Your financial records are stored
              locally on this device.
            </p>

          </div>

        </div>

      )}

      {offlineReady && (

        <div className="pwa-notification">

          <ShieldCheck
            size={25}
            className="pwa-success-icon"
          />

          <div className="pwa-notification-content">

            <strong>Ready for offline use</strong>

            <p>
              FinTrack has cached its application
              files on this device.
            </p>

          </div>

          <button
            className="pwa-close-button"
            onClick={() => setOfflineReady(false)}
            aria-label="Dismiss notification"
          >

            <X size={18} />

          </button>

        </div>

      )}

      {needRefresh && (

        <div className="pwa-update-notification">

          <RefreshCw
            size={24}
            className={updating ? "pwa-spinning" : ""}
          />

          <div className="pwa-notification-content">

            <strong>FinTrack update available</strong>

            <p>
              A new version is ready.
              Save unfinished entries before updating.
            </p>

            <div className="pwa-update-actions">

              <button
                className="pwa-primary-button"
                onClick={updateApp}
                disabled={updating}
              >

                {updating ? "Updating..." : "Update now"}

              </button>

              <button
                className="pwa-secondary-button"
                onClick={() => setNeedRefresh(false)}
                disabled={updating}
              >

                Later

              </button>

            </div>

          </div>

        </div>

      )}

      {showInstructions && (

        <div
          className="pwa-modal-overlay"
          onClick={() => setShowInstructions(false)}
        >

          <section
            className="pwa-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-title"
            onClick={event => event.stopPropagation()}
          >

            <div className="pwa-modal-header">

              <Smartphone size={28} />

              <button
                className="pwa-close-button"
                onClick={() => setShowInstructions(false)}
                aria-label="Close instructions"
              >

                <X size={22} />

              </button>

            </div>

            <h2 id="install-title">
              Install FinTrack
            </h2>

            {isIOS ? (

              <>

                <p>
                  Open FinTrack using Safari
                  on your iPhone or iPad.
                </p>

                <div className="pwa-instruction">

                  <Share size={20} />

                  <span>
                    Tap the Share button.
                  </span>

                </div>

                <div className="pwa-instruction">

                  <Smartphone size={20} />

                  <span>
                    Select Add to Home Screen.
                  </span>

                </div>

                <div className="pwa-instruction">

                  <CheckCircle size={20} />

                  <span>
                    Confirm by tapping Add.
                  </span>

                </div>

              </>

            ) : (

              <>

                <p>
                  If automatic installation is
                  unavailable, use your browser menu.
                </p>

                <div className="pwa-instruction">

                  <span>1.</span>

                  <span>
                    Open Chrome or Microsoft Edge.
                  </span>

                </div>

                <div className="pwa-instruction">

                  <span>2.</span>

                  <span>
                    Open the browser menu.
                  </span>

                </div>

                <div className="pwa-instruction">

                  <span>3.</span>

                  <span>
                    Look for Install FinTrack,
                    Install App, or Add to Home Screen.
                  </span>

                </div>

                <p>
                  Installation requires a supported
                  browser and a secure website.
                </p>

              </>

            )}

            <button
              className="pwa-primary-button pwa-full-button"
              onClick={() => setShowInstructions(false)}
            >

              Understood

            </button>

          </section>

        </div>

      )}

      {(message || registrationError) && (

        <div className="pwa-notification">

          <div className="pwa-notification-content">

            <p>
              {registrationError || message}
            </p>

          </div>

          <button
            className="pwa-close-button"
            onClick={() => {
              setMessage("");
              setRegistrationError("");
            }}
            aria-label="Dismiss message"
          >

            <X size={18} />

          </button>

        </div>

      )}

    </>

  );

}
