import { useState, useEffect, useCallback, useRef } from "react";
import { apiRequest } from "./api";
import "./App.css";

// Czas sesji bezczynności w sekundach (10 minut = 600 sekund)
const SESSION_TIMEOUT_SECONDS = 600;

// Dane logowania dla Administratora
const ADMIN_CREDENTIALS = {
  username: "admin",
  password: "admin123"
};

const RZESZOW_DISTRICTS = [
  "Baranówka", "Bzianka", "Drabinianka", "Kmity", "Krakowska-Południe",
  "Króla Stanisława Augusta", "Miłocin", "Miłocin – św. Huberta", "Os. 1000-Lecia",
  "Os. Biała", "Os. Budziwój", "Os. Dąbrowskiego", "Os. Franciszka Kotuli",
  "Os. Generała Grota-Roweckiego", "Os. Matysówka", "Os. Mieszka I",
  "Os. Nowe Miasto", "Os. Paderewskiego", "Os. Piastów", "Os. Pułaskiego",
  "Os. Staroniwa", "Os. Władysława Andersa", "Os. Zalesie", "Os. Zawiszy Czarnego",
  "Pobitno", "Pogwizdów Nowy", "Przybyszówka", "Staromieście", "Słocina",
  "Wilkowyja", "Załęże", "Zwięczyca", "Śródmieście"
];

const translateData = (text) => {
  if (!text) return "";
  let translated = text;
  translated = translated.replace("Temperature Sensor 01", "Czujnik Temperatury");
  translated = translated.replace("Humidity Sensor 01", "Czujnik Wilgotności");
  translated = translated.replace("Multi Sensor 01", "Moduł Klimatyczny (Główny)");
  translated = translated.replace("Multi Sensor 02", "Moduł Klimatyczny (Zapas)");
  translated = translated.replace("Warehouse", "Śródmieście");
  translated = translated.replace("Office", "Os. Nowe Miasto");
  translated = translated.replace("Server room", "Baranówka");
  translated = translated.replace("Laboratory", "Os. Zalesie");
  translated = translated.replace("multi_sensor", "Multisensor");
  translated = translated.replace("temperature", "Temperatura");
  translated = translated.replace("humidity", "Wilgotność");
  return translated;
};

const formatTime = (totalSeconds) => {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
};

const Icons = {
  Temp: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/></svg>,
  Drop: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/></svg>,
  Map: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>,
  Activity: () => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>,
  Tree: () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22v-8"/><path d="M7 14s-2-2-2-4a5 5 0 0 1 10 0c0 2-2 4-2 4"/><path d="M12 14c0-2.5-2-4-2-4"/><path d="M12 14c0-2 1.5-3 1.5-3"/></svg>,
  Download: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>,
  Plus: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>,
  Alert: () => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>,
  Global: () => <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>,
  Moon: () => <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>,
  Sun: () => <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>,
  Heart: ({ filled }) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
    </svg>
  ),
  Lock: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>,
  LogOut: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>,
  Clock: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>,
  Menu: () => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>,
  Close: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
};

const HeroIllustration = () => (
  <svg className="svg-graphic" viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="200" cy="150" r="100" stroke="var(--color-goldenrod)" strokeWidth="2" strokeDasharray="8 8" opacity="0.8"/>
    <circle cx="200" cy="150" r="60" fill="var(--color-deep-maroon)" fillOpacity="0.8" stroke="var(--color-kobicha)" strokeWidth="4"/>
    <circle cx="200" cy="150" r="20" fill="var(--color-goldenrod)"/>
    <path d="M200 130L260 90M200 170L140 210M220 150L280 180M180 150L120 120" stroke="var(--color-coyote)" strokeWidth="3" strokeLinecap="round"/>
    <circle cx="260" cy="90" r="10" fill="var(--color-earth-green)"/><circle cx="140" cy="210" r="10" fill="var(--color-earth-green)"/>
    <circle cx="280" cy="180" r="10" fill="var(--color-earth-green)"/><circle cx="120" cy="120" r="10" fill="var(--color-earth-green)"/>
  </svg>
);

const RzeszowMap = ({ devices, type }) => {
  const getColor = (districtName) => {
    const count = devices.filter(d => translateData(d.location) === districtName).length;
    if (type === "temp") {
      if (count >= 2) return "var(--color-deep-maroon)";
      if (count === 1) return "var(--color-goldenrod)";
      return "var(--color-old-lace)";
    } else {
      if (count >= 2) return "var(--color-earth-green)";
      if (count === 1) return "var(--color-coyote)";
      return "var(--color-old-lace)";
    }
  };

  const mapPaths = [
    { name: "Pogwizdów Nowy", d: "M28 8 L45 5 L55 25 L35 30 Z" },
    { name: "Miłocin – św. Huberta", d: "M55 25 L75 22 L70 35 L45 38 Z" },
    { name: "Miłocin", d: "M45 38 L70 35 L75 50 L50 48 Z" },
    { name: "Os. Władysława Andersa", d: "M75 50 L90 55 L85 68 L60 62 Z" },
    { name: "Baranówka", d: "M60 62 L85 68 L80 80 L55 75 Z" },
    { name: "Staromieście", d: "M75 22 L110 25 L105 55 L75 50 Z" },
    { name: "Os. 1000-Lecia", d: "M105 55 L115 58 L110 75 L95 72 L90 55 Z" },
    { name: "Załęże", d: "M110 25 L145 30 L150 70 L115 58 L105 55 Z" },
    { name: "Przybyszówka", d: "M15 35 L45 38 L50 48 L55 75 L45 95 L10 85 Z" },
    { name: "Os. Franciszka Kotuli", d: "M45 95 L55 75 L80 80 L70 95 L60 110 Z" },
    { name: "Krakowska-Południe", d: "M60 110 L70 95 L75 105 L65 120 Z" },
    { name: "Kmity", d: "M70 95 L80 80 L90 90 L80 102 Z" },
    { name: "Bzianka", d: "M10 85 L45 95 L40 135 L5 120 Z" },
    { name: "Śródmieście", d: "M90 90 L105 85 L110 100 L95 108 Z" },
    { name: "Os. Paderewskiego", d: "M105 85 L115 80 L120 95 L110 100 Z" },
    { name: "Os. Pułaskiego", d: "M80 102 L90 90 L95 108 L85 115 Z" },
    { name: "Os. Generała Grota-Roweckiego", d: "M95 108 L110 100 L115 120 L100 125 Z" },
    { name: "Os. Dąbrowskiego", d: "M85 115 L95 108 L100 125 L85 135 Z" },
    { name: "Os. Staroniwa", d: "M65 120 L85 115 L85 135 L70 145 Z" },
    { name: "Os. Piastów", d: "M85 135 L100 125 L95 140 L85 145 Z" },
    { name: "Os. Zawiszy Czarnego", d: "M85 145 L95 140 L90 160 L80 155 Z" },
    { name: "Zwięczyca", d: "M40 135 L70 145 L80 155 L65 175 L30 155 Z" },
    { name: "Os. Nowe Miasto", d: "M110 100 L120 95 L135 110 L125 120 L115 120 Z" },
    { name: "Os. Mieszka I", d: "M120 95 L140 90 L145 105 L135 110 Z" },
    { name: "Pobitno", d: "M110 75 L115 80 L140 90 L150 70 L115 58 Z" },
    { name: "Wilkowyja", d: "M150 70 L170 85 L165 115 L145 105 L140 90 Z" },
    { name: "Słocina", d: "M145 105 L165 115 L155 145 L135 135 L135 110 Z" },
    { name: "Os. Zalesie", d: "M125 120 L135 110 L135 135 L115 140 Z" },
    { name: "Os. Drabinianka", d: "M100 125 L115 120 L115 140 L120 165 L90 160 L95 140 Z" },
    { name: "Os. Matysówka", d: "M135 135 L155 145 L145 175 L120 165 L115 140 Z" },
    { name: "Os. Biała", d: "M120 165 L145 175 L135 200 L115 190 Z" },
    { name: "Os. Budziwój", d: "M90 160 L120 165 L115 190 L95 240 L70 200 Z" }
  ];

  return (
    <svg viewBox="0 0 180 250" className="rzeszow-svg" role="img" aria-label="Mapa dzielnic Rzeszowa">
      {mapPaths.map((pathObj, idx) => (
        <path
          key={idx}
          d={pathObj.d}
          className="district-path"
          fill={getColor(pathObj.name)}
        >
          <title>{pathObj.name}</title>
        </path>
      ))}
    </svg>
  );
};

export default function App() {
  const [isDarkTheme, setIsDarkTheme] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Autoryzacja i sesja Administratora (10 minut bezczynności)
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [loginForm, setLoginForm] = useState({ username: "", password: "" });
  const [loginError, setLoginError] = useState("");
  const [remainingSeconds, setRemainingSeconds] = useState(SESSION_TIMEOUT_SECONDS);
  const [sessionNotice, setSessionNotice] = useState("");
  const lastActivityRef = useRef(Date.now());

  // Ulubione czujniki (dla zwykłego użytkownika, zapisywane w localStorage)
  const [favoriteIds, setFavoriteIds] = useState(() => {
    try {
      const saved = localStorage.getItem("humidix_favorites");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [stationTab, setStationTab] = useState("all"); // "all" | "favorites"

  // Dane z backendu
  const [summary, setSummary] = useState(null);
  const [devices, setDevices] = useState([]);
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [telemetry, setTelemetry] = useState([]);
  const [newDevice, setNewDevice] = useState({ name: "", location: RZESZOW_DISTRICTS[0], kind: "temperature", status: "online" });
  const [newReading, setNewReading] = useState({ temperature_c: "", humidity_pct: "" });

  // Obsługa trybu nocnego
  useEffect(() => {
    if (isDarkTheme) {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  }, [isDarkTheme]);

  // Zapis ulubionych w localStorage
  useEffect(() => {
    try {
      localStorage.setItem("humidix_favorites", JSON.stringify(favoriteIds));
    } catch (err) {
      console.error("Nie udało się zapisać ulubionych:", err);
    }
  }, [favoriteIds]);

  // Mechanizm 10-minutowej sesji bezczynności dla Administratora
  useEffect(() => {
    if (!isAdmin) return;

    lastActivityRef.current = Date.now();
    setRemainingSeconds(SESSION_TIMEOUT_SECONDS);

    const resetInactivityTimer = () => {
      lastActivityRef.current = Date.now();
    };

    const activityEvents = ["mousemove", "mousedown", "keydown", "scroll", "touchstart", "click"];
    activityEvents.forEach((evt) => window.addEventListener(evt, resetInactivityTimer, { passive: true }));

    const intervalId = setInterval(() => {
      const elapsedSeconds = Math.floor((Date.now() - lastActivityRef.current) / 1000);
      const left = Math.max(SESSION_TIMEOUT_SECONDS - elapsedSeconds, 0);
      setRemainingSeconds(left);

      if (left <= 0) {
        setIsAdmin(false);
        setSessionNotice("Sesja administratora wygasła po 10 minutach bezczynności. Nastąpiło automatyczne wylogowanie.");
        clearInterval(intervalId);
      }
    }, 1000);

    return () => {
      activityEvents.forEach((evt) => window.removeEventListener(evt, resetInactivityTimer));
      clearInterval(intervalId);
    };
  }, [isAdmin]);

  const loadData = useCallback(async () => {
    try {
      setSummary(await apiRequest("/api/dashboard/summary"));
      setDevices(await apiRequest("/api/devices"));
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleLoginSubmit = (e) => {
    e.preventDefault();
    if (
      loginForm.username.trim() === ADMIN_CREDENTIALS.username &&
      loginForm.password === ADMIN_CREDENTIALS.password
    ) {
      setIsAdmin(true);
      setStationTab("all");
      setIsLoginModalOpen(false);
      setLoginForm({ username: "", password: "" });
      setLoginError("");
      setSessionNotice("");
      setIsMobileMenuOpen(false);
    } else {
      setLoginError("Nieprawidłowy login lub hasło administratora.");
    }
  };

  const handleLogout = () => {
    setIsAdmin(false);
    setSessionNotice("Wylogowano z konta administratora. Przełączono na tryb zwykłego użytkownika.");
    setIsMobileMenuOpen(false);
  };

  const toggleFavorite = (deviceId, e) => {
    e.preventDefault();
    e.stopPropagation();
    setFavoriteIds((prev) =>
      prev.includes(deviceId) ? prev.filter((id) => id !== deviceId) : [...prev, deviceId]
    );
  };

  const openFavoritesSection = () => {
    setStationTab("favorites");
    setIsMobileMenuOpen(false);
  };

  const handleSelectDevice = async (device) => {
    setSelectedDevice(device);
    setNewReading({ temperature_c: "", humidity_pct: "" });
    try {
      setTelemetry(await apiRequest(`/api/devices/${device.id}/telemetry?limit=40`));
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateDevice = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    await apiRequest("/api/devices", { method: "POST", body: JSON.stringify(newDevice) });
    setNewDevice({ name: "", location: RZESZOW_DISTRICTS[0], kind: "temperature", status: "online" });
    loadData();
  };

  const handleAddReading = async (e) => {
    e.preventDefault();
    if (!isAdmin || !selectedDevice) return;
    const payload = {};
    if (newReading.temperature_c) payload.temperature_c = parseFloat(newReading.temperature_c);
    if (newReading.humidity_pct) payload.humidity_pct = parseFloat(newReading.humidity_pct);
    await apiRequest(`/api/devices/${selectedDevice.id}/telemetry`, { method: "POST", body: JSON.stringify(payload) });
    setNewReading({ temperature_c: "", humidity_pct: "" });
    handleSelectDevice(selectedDevice);
    loadData();
  };

  const downloadCSV = () => {
    if (!telemetry.length) return;
    const headers = ["Data", "Czas", "Temperatura (C)", "Wilgotnosc (%)"];
    const rows = telemetry.map(t => {
      const d = new Date(t.recorded_at);
      return [d.toLocaleDateString(), d.toLocaleTimeString(), t.temperature_c ?? "", t.humidity_pct ?? ""].join(",");
    });
    const link = document.createElement("a");
    link.href = encodeURI("data:text/csv;charset=utf-8," + [headers.join(","), ...rows].join("\n"));
    link.download = `pomiary_${selectedDevice.id}.csv`;
    link.click();
  };

  const getStats = (type) => {
    if (!telemetry.length) return { min: "—", max: "—", avg: "—" };
    const values = telemetry.map(t => type === "humidity" ? t.humidity_pct : t.temperature_c).filter(v => v != null);
    if (!values.length) return { min: "—", max: "—", avg: "—" };
    return {
      min: Math.min(...values).toFixed(1),
      max: Math.max(...values).toFixed(1),
      avg: (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1)
    };
  };

  const getWarningDetails = () => {
    if (!selectedDevice || selectedDevice.status !== "warning" || !telemetry.length) return null;
    const latest = telemetry[0];
    const issues = [];
    const impacts = [];

    if (latest.temperature_c > 32) {
      issues.push(`Wysoka temperatura (${latest.temperature_c}°C)`);
      impacts.push("przegrzanie układów", "ryzyko wystąpienia pożaru");
    } else if (latest.temperature_c < -5) {
      issues.push(`Krytycznie niska temperatura (${latest.temperature_c}°C)`);
      impacts.push("ryzyko zamarzania", "spadek żywotności baterii");
    }

    if (latest.humidity_pct > 75) {
      issues.push(`Zbyt wysoka wilgotność (${latest.humidity_pct}%)`);
      impacts.push("rozwój grzybów", "ryzyko powstawania prądów błądzących");
    } else if (latest.humidity_pct < 15) {
      issues.push(`Skrajnie niska wilgotność (${latest.humidity_pct}%)`);
      impacts.push("wyładowania elektrostatyczne", "uszkodzenia elektroniki");
    }

    if (issues.length === 0) return "Błąd komunikacji lub test systemu.";
    return `Wykryto anomalię: ${issues.join(" oraz ")}. Skutki zignorowania: ${impacts.join(", ")}.`;
  };

  // Lista czujników wyświetlana w aktualnej zakładce
  const favoriteDevicesCount = devices.filter(d => favoriteIds.includes(d.id)).length;
  const visibleDevices = (!isAdmin && stationTab === "favorites")
    ? devices.filter(d => favoriteIds.includes(d.id))
    : devices;

  return (
    <>
      <nav className="top-navbar">
        <div className="brand-wrapper">
          <a href="#strona-glowna" className="brand">Humidix</a>
          <span className={`role-pill ${isAdmin ? "admin" : ""}`}>
            {isAdmin ? "Administrator" : "Użytkownik"}
          </span>
        </div>

        <div className="nav-links">
          <a href="#strona-glowna" className="nav-link">Strona Główna</a>
          {!isAdmin && (
            <a href="#rejestracja" className="nav-link" onClick={openFavoritesSection}>
              Ulubione ({favoriteDevicesCount})
            </a>
          )}
          <a href="#rejestracja" className="nav-link" onClick={() => setStationTab("all")}>
            {isAdmin ? "Nowa Stacja" : "Baza Stacji"}
          </a>
          <a href="#statystyka" className="nav-link">Statystyka</a>
          <a href="#mapy-klimatyczne" className="nav-link">Mapy Klimatyczne</a>
        </div>

        <div className="nav-actions">
          {isAdmin ? (
            <>
              <span
                className={`session-timer-badge ${remainingSeconds <= 60 ? "low" : ""}`}
                title="Czas do automatycznego wylogowania przy braku aktywności"
              >
                <Icons.Clock /> Sesja: {formatTime(remainingSeconds)}
              </span>
              <button type="button" className="btn-nav-logout" onClick={handleLogout}>
                <Icons.LogOut /> Wyloguj
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn-nav-auth"
              onClick={() => { setIsLoginModalOpen(true); setLoginError(""); }}
            >
              <Icons.Lock /> Zaloguj (Admin)
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsDarkTheme(!isDarkTheme)}
            className="theme-toggle"
            title="Zmień motyw"
            aria-label="Zmień motyw jasny lub ciemny"
          >
            {isDarkTheme ? <Icons.Sun /> : <Icons.Moon />}
          </button>

          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label="Otwórz lub zamknij menu nawigacji"
          >
            {isMobileMenuOpen ? <Icons.Close /> : <Icons.Menu />}
          </button>
        </div>
      </nav>

      {/* Rozwijane menu na telefony i tablety */}
      {isMobileMenuOpen && (
        <div className="mobile-drawer">
          <a href="#strona-glowna" className="nav-link" onClick={() => setIsMobileMenuOpen(false)}>Strona Główna</a>
          {!isAdmin && (
            <a href="#rejestracja" className="nav-link" onClick={openFavoritesSection}>
              Ulubione czujniki ({favoriteDevicesCount})
            </a>
          )}
          <a
            href="#rejestracja"
            className="nav-link"
            onClick={() => { setStationTab("all"); setIsMobileMenuOpen(false); }}
          >
            {isAdmin ? "Nowa Stacja" : "Baza Stacji"}
          </a>
          <a href="#statystyka" className="nav-link" onClick={() => setIsMobileMenuOpen(false)}>Statystyka</a>
          <a href="#mapy-klimatyczne" className="nav-link" onClick={() => setIsMobileMenuOpen(false)}>Mapy Klimatyczne</a>

          <div className="mobile-drawer-footer">
            {isAdmin ? (
              <>
                <span className={`session-timer-badge ${remainingSeconds <= 60 ? "low" : ""}`}>
                  <Icons.Clock /> Sesja Admina: {formatTime(remainingSeconds)}
                </span>
                <button type="button" className="btn-nav-logout" onClick={handleLogout}>
                  <Icons.LogOut /> Wyloguj
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn-nav-auth"
                onClick={() => { setIsLoginModalOpen(true); setIsMobileMenuOpen(false); setLoginError(""); }}
              >
                <Icons.Lock /> Panel logowania (Admin)
              </button>
            )}
          </div>
        </div>
      )}

      {/* Modal logowania Administratora */}
      {isLoginModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsLoginModalOpen(false)}>
          <div className="login-modal" onClick={(e) => e.stopPropagation()}>
            <div className="login-modal-header">
              <h2 className="login-modal-title"><Icons.Lock /> Panel Administratora</h2>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setIsLoginModalOpen(false)}
                aria-label="Zamknij okno logowania"
              >
                <Icons.Close />
              </button>
            </div>
            <p className="login-modal-desc">
              Zaloguj się, aby dodawać nowe stacje i rejestrować pomiary. Sesja wygasa automatycznie po 10 minutach bezczynności.
            </p>

            <form onSubmit={handleLoginSubmit} className="login-form">
              <div>
                <label className="login-field-label" htmlFor="admin-username">Login</label>
                <input
                  id="admin-username"
                  type="text"
                  className="login-input"
                  placeholder="Wpisz login administratora"
                  autoComplete="username"
                  required
                  value={loginForm.username}
                  onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
                />
              </div>

              <div>
                <label className="login-field-label" htmlFor="admin-password">Hasło</label>
                <input
                  id="admin-password"
                  type="password"
                  className="login-input"
                  placeholder="••••••••"
                  autoComplete="current-password"
                  required
                  value={loginForm.password}
                  onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                />
              </div>

              {loginError && <div className="login-error">{loginError}</div>}

              <button type="submit" className="btn-nav-auth" style={{ width: "100%", justifyContent: "center", padding: "14px" }}>
                Zaloguj się
              </button>
            </form>

            <div className="login-hint">
              Hasło jest automatycznie ukrywane podczas wpisywania.
            </div>
          </div>
        </div>
      )}

      <div className="layout-container" id="strona-glowna">

        {sessionNotice && (
          <div className="session-banner" role="alert">
            <span>{sessionNotice}</span>
            <button
              type="button"
              className="session-banner-close"
              onClick={() => setSessionNotice("")}
              aria-label="Zamknij powiadomienie"
            >
              <Icons.Close />
            </button>
          </div>
        )}

        <section className="hero-section">
          <div className="hero-text">
            <h1 className="hero-title">Stacja<br/>Środowiskowa</h1>
            <p className="hero-subtitle">
              Monitoruj parametry środowiskowe, analizuj dane w czasie rzeczywistym i zarządzaj infrastrukturą pomiarową IoT w Rzeszowie z niezwykłą precyzją.
            </p>
          </div>
          <div className="hero-illustration">
            <HeroIllustration />
          </div>
        </section>

        <section className="stats-grid">
          <div className="stat-card c-maroon">
            <div className="stat-icon"><Icons.Tree /></div>
            <div className="stat-label">Rozlokowane stacje</div>
            <div className="stat-number">{summary?.total_devices ?? 0}</div>
          </div>
          <div className="stat-card c-gold">
            <div className="stat-icon"><Icons.Activity /></div>
            <div className="stat-label">Aktywne czujniki</div>
            <div className="stat-number">{summary?.online_devices ?? 0}</div>
          </div>
          <div className="stat-card c-green">
            <div className="stat-icon"><Icons.Map /></div>
            <div className="stat-label">Zgromadzone dane</div>
            <div className="stat-number">{summary?.total_readings ?? 0}</div>
          </div>
        </section>

        <div className="glass-panel panel-green" id="rejestracja">
          <h2 className="section-title">
            <Icons.Plus /> {isAdmin ? "Zarejestruj nową stację" : "Baza stacji pomiarowych"}
          </h2>

          {isAdmin ? (
            <form onSubmit={handleCreateDevice} className="form-row" style={{ marginBottom: "44px" }}>
              <div className="input-group">
                <span className="input-icon"><Icons.Activity /></span>
                <input
                  className="soft-input"
                  placeholder="Nazwa stacji (np. Stacja Główna)"
                  required
                  value={newDevice.name}
                  onChange={e => setNewDevice({ ...newDevice, name: e.target.value })}
                />
              </div>
              <div className="input-group">
                <span className="input-icon"><Icons.Map /></span>
                <select
                  className="soft-select"
                  value={newDevice.location}
                  onChange={e => setNewDevice({ ...newDevice, location: e.target.value })}
                >
                  {RZESZOW_DISTRICTS.map(dist => <option key={dist} value={dist}>{dist}</option>)}
                </select>
              </div>
              <div className="input-group">
                <span className="input-icon"><Icons.Temp /></span>
                <select
                  className="soft-select"
                  value={newDevice.kind}
                  onChange={e => setNewDevice({ ...newDevice, kind: e.target.value })}
                >
                  <option value="temperature">Czujnik Temperatury</option>
                  <option value="humidity">Czujnik Wilgotności</option>
                  <option value="multi_sensor">Moduł Klimatyczny</option>
                </select>
              </div>
              <button type="submit" className="btn-accent">Dodaj Urządzenie</button>
            </form>
          ) : (
            <div className="admin-lock-box">
              <div className="admin-lock-text">
                <Icons.Lock />
                <span>
                  Przeglądasz system jako <strong>zwykły użytkownik</strong> – możesz dodawać czujniki do ulubionych. Aby rejestrować nowe stacje, zaloguj się jako administrator.
                </span>
              </div>
              <button
                type="button"
                className="btn-accent"
                onClick={() => { setIsLoginModalOpen(true); setLoginError(""); }}
              >
                Zaloguj jako Admin
              </button>
            </div>
          )}

          <div className="stations-toolbar">
            <h3 style={{ color: "var(--text-on-dark)", fontFamily: "Inter", fontSize: "1.3rem" }}>
              {(!isAdmin && stationTab === "favorites") ? "Ulubione czujniki" : "Baza aktywnych stacji"}
            </h3>

            {!isAdmin && (
              <div className="station-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={stationTab === "all"}
                  className={`station-tab-btn ${stationTab === "all" ? "active" : ""}`}
                  onClick={() => setStationTab("all")}
                >
                  Wszystkie stacje ({devices.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={stationTab === "favorites"}
                  className={`station-tab-btn ${stationTab === "favorites" ? "active" : ""}`}
                  onClick={() => setStationTab("favorites")}
                >
                  <Icons.Heart filled={stationTab === "favorites"} />
                  Ulubione czujniki ({favoriteDevicesCount})
                </button>
              </div>
            )}
          </div>

          {visibleDevices.length === 0 ? (
            <div className="empty-favorites">
              <p style={{ fontSize: "1.05rem", marginBottom: "14px" }}>
                {(!isAdmin && stationTab === "favorites")
                  ? "Nie masz jeszcze żadnych ulubionych czujników. Kliknij serduszko na wybranej karcie, aby dodać stację do tej zakładki."
                  : "Brak zarejestrowanych stacji w systemie."}
              </p>
              {(!isAdmin && stationTab === "favorites") && (
                <button type="button" className="btn-soft" onClick={() => setStationTab("all")}>
                  Pokaż wszystkie stacje
                </button>
              )}
            </div>
          ) : (
            <div className="devices-grid">
              {visibleDevices.map(dev => {
                const isFav = favoriteIds.includes(dev.id);
                return (
                  <a href="#statystyka" key={dev.id} className="device-card" onClick={() => handleSelectDevice(dev)}>
                    <div className="device-header">
                      <span className={`device-badge ${dev.status}`}>{dev.status}</span>
                      <div className="device-header-right">
                        <div style={{ color: "var(--text-on-dark-muted)", display: "inline-flex" }}>
                          {dev.kind === "temperature" ? <Icons.Temp /> : <Icons.Drop />}
                        </div>
                        {!isAdmin && (
                          <button
                            type="button"
                            className={`fav-btn ${isFav ? "is-fav" : ""}`}
                            onClick={(e) => toggleFavorite(dev.id, e)}
                            title={isFav ? "Usuń z ulubionych" : "Dodaj do ulubionych"}
                            aria-label={isFav ? "Usuń czujnik z ulubionych" : "Dodaj czujnik do ulubionych"}
                          >
                            <Icons.Heart filled={isFav} />
                          </button>
                        )}
                      </div>
                    </div>
                    <h3 className="device-name">{translateData(dev.name)}</h3>
                    <div className="device-meta">
                      <span className="meta-item"><Icons.Map /> {translateData(dev.location)}</span>
                      <span className="meta-item" style={{ color: "var(--text-on-dark-muted)" }}>{translateData(dev.kind)}</span>
                    </div>
                  </a>
                );
              })}
            </div>
          )}
        </div>

        <div className="glass-panel panel-maroon" id="statystyka">
          {selectedDevice ? (
            <>
              <div className="analytics-header">
                <div>
                  <h2 className="section-title" style={{ marginBottom: "8px" }}>
                    Statystyka i Pomiary: {translateData(selectedDevice.name)}
                  </h2>
                  <div className="analytics-meta-row">
                    <span className="meta-item"><Icons.Map /> Dzielnica: <strong>{translateData(selectedDevice.location)}</strong></span>
                    <span className="meta-item">
                      {selectedDevice.kind === "temperature" ? <Icons.Temp /> : <Icons.Drop />}
                      <strong>{translateData(selectedDevice.kind)}</strong>
                    </span>
                  </div>
                </div>
                <button type="button" className="btn-soft" onClick={downloadCSV}>
                  <Icons.Download /> Pobierz Statystyki CSV
                </button>
              </div>

              {selectedDevice.status === "warning" && (
                <div className="warning-alert">
                  <h4><Icons.Alert /> Alert Środowiskowy (Status: Warning)</h4>
                  <p><strong>Zdiagnozowany problem: </strong> {getWarningDetails()}</p>
                </div>
              )}

              <div className="analytics-body">
                <div className="reading-form-box">
                  <h3 style={{ marginBottom: "20px", fontFamily: "Inter", fontSize: "1.15rem", color: "var(--text-on-dark)" }}>
                    Dodaj symulowany pomiar
                  </h3>

                  {isAdmin ? (
                    <form onSubmit={handleAddReading} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                      {selectedDevice.kind !== "humidity" && (
                        <div className="input-group">
                          <span className="input-icon"><Icons.Temp /></span>
                          <input
                            className="soft-input"
                            type="number"
                            min={-40}
                            max={125}
                            step="0.1"
                            placeholder="Temperatura (°C)"
                            required={selectedDevice.kind === "temperature"}
                            value={newReading.temperature_c}
                            onChange={e => setNewReading({ ...newReading, temperature_c: e.target.value })}
                          />
                        </div>
                      )}
                      {selectedDevice.kind !== "temperature" && (
                        <div className="input-group">
                          <span className="input-icon"><Icons.Drop /></span>
                          <input
                            className="soft-input"
                            type="number"
                            min = {0}
                            max = {100}
                            step="0.1"
                            placeholder="Wilgotność (%)"
                            required={selectedDevice.kind === "humidity"}
                            value={newReading.humidity_pct}
                            onChange={e => setNewReading({ ...newReading, humidity_pct: e.target.value })}
                          />
                        </div>
                      )}
                      <button type="submit" className="btn-accent" style={{ width: "100%", marginTop: "6px" }}>
                        Zapisz
                      </button>
                    </form>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                      <p style={{ color: "var(--text-on-dark-muted)", lineHeight: "1.5", fontSize: "0.95rem" }}>
                        Ręczne dopisywanie pomiarów do bazy wymaga uprawnień administratora.
                      </p>
                      <button
                        type="button"
                        className="btn-accent"
                        style={{ width: "100%" }}
                        onClick={() => { setIsLoginModalOpen(true); setLoginError(""); }}
                      >
                        <Icons.Lock /> Zaloguj jako Admin
                      </button>
                    </div>
                  )}
                </div>

                <div className="kpi-wrapper">
                  {selectedDevice.kind !== "humidity" && (
                    <>
                      <h4 className="kpi-row-title">Zestawienie: Temperatura (°C)</h4>
                      <div className="kpi-grid">
                        <div className="kpi-box">
                          <div className="kpi-label">Najniższy pomiar</div>
                          <div className="kpi-value">{getStats("temperature").min}</div>
                        </div>
                        <div className="kpi-box" style={{ background: "rgba(255,255,255,0.12)" }}>
                          <div className="kpi-label" style={{ color: "#fff" }}>Średnia wartość</div>
                          <div className="kpi-value" style={{ color: "var(--color-goldenrod)" }}>{getStats("temperature").avg}</div>
                        </div>
                        <div className="kpi-box">
                          <div className="kpi-label">Najwyższy pomiar</div>
                          <div className="kpi-value">{getStats("temperature").max}</div>
                        </div>
                      </div>
                    </>
                  )}

                  {selectedDevice.kind !== "temperature" && (
                    <>
                      <h4 className="kpi-row-title">Zestawienie: Wilgotność (%)</h4>
                      <div className="kpi-grid">
                        <div className="kpi-box">
                          <div className="kpi-label">Najniższy pomiar</div>
                          <div className="kpi-value">{getStats("humidity").min}</div>
                        </div>
                        <div className="kpi-box" style={{ background: "rgba(255,255,255,0.12)" }}>
                          <div className="kpi-label" style={{ color: "#fff" }}>Średnia wartość</div>
                          <div className="kpi-value" style={{ color: "var(--color-goldenrod)" }}>{getStats("humidity").avg}</div>
                        </div>
                        <div className="kpi-box">
                          <div className="kpi-label">Najwyższy pomiar</div>
                          <div className="kpi-value">{getStats("humidity").max}</div>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="chart-container">
                <h3 style={{ fontFamily: "Inter", fontSize: "1.05rem", color: "var(--text-on-dark-muted)", marginBottom: "16px" }}>
                  Historia odczytów (Wykres zespolony)
                </h3>
                <div className="chart-bars">
                  {telemetry.slice().reverse().map(t => {
                    const val = t.temperature_c ?? t.humidity_pct ?? 0;
                    const height = Math.min(Math.max((val / 100) * 100, 5), 100);
                    return (
                      <div
                        key={t.id}
                        className="bar"
                        style={{ height: `${height}%` }}
                        title={`Wartość: ${val} | Data: ${new Date(t.recorded_at).toLocaleTimeString()}`}
                      ></div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div style={{ textAlign: "center", padding: "64px 16px" }}>
              <div style={{ display: "inline-block", padding: "28px", background: "rgba(0,0,0,0.2)", borderRadius: "50%", marginBottom: "20px", color: "var(--text-on-dark-muted)" }}>
                <Icons.Activity />
              </div>
              <h2 style={{ fontFamily: "Syne", fontSize: "clamp(1.6rem, 3vw, 2.4rem)", marginBottom: "12px", color: "var(--text-on-dark)" }}>
                Brak aktywnego kontekstu
              </h2>
              <p style={{ color: "var(--text-on-dark-muted)", fontSize: "1.05rem" }}>
                Wybierz stację z bazy powyżej, aby odblokować panel statystyczny.
              </p>
            </div>
          )}
        </div>

        <div className="glass-panel panel-light" id="mapy-klimatyczne">
          <h2 className="section-title"><Icons.Global /> Mapy Klimatyczne (Rzeszów)</h2>
          <p style={{ color: "var(--color-kobicha)", marginBottom: "32px", fontSize: "1.05rem", lineHeight: "1.6" }}>
            Poniższe kartogramy przedstawiają rzeczywiste obrysy 33 dzielnic Rzeszowa. Pozwalają na wizualną weryfikację nagromadzenia stacji pomiarowych. Najedź kursorem na dany obszar, aby sprawdzić nazwę dzielnicy.
          </p>

          <div className="maps-grid">
            <div className="map-card">
              <h3 className="map-title">Ośrodki Temperatury</h3>
              <div className="map-svg-container">
                <RzeszowMap devices={devices} type="temp" />
              </div>
              <div className="map-legend">
                <span className="legend-label" style={{ textAlign: "right" }}>Jasno<br/>(Czysto)</span>
                <div className="legend-bar legend-temp"></div>
                <span className="legend-label" style={{ textAlign: "left" }}>Ciemno<br/>(Ostrzeżenie)</span>
              </div>
            </div>

            <div className="map-card">
              <h3 className="map-title">Ośrodki Wilgotności</h3>
              <div className="map-svg-container">
                <RzeszowMap devices={devices} type="hum" />
              </div>
              <div className="map-legend">
                <span className="legend-label" style={{ textAlign: "right" }}>Jasno<br/>(Czysto)</span>
                <div className="legend-bar legend-hum"></div>
                <span className="legend-label" style={{ textAlign: "left" }}>Ciemno<br/>(Ostrzeżenie)</span>
              </div>
            </div>
          </div>
        </div>

      </div>
    </>
  );
}