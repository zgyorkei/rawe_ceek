import { Navigate, Route, Routes } from 'react-router';
import Nav from './components/Nav';
import PageFrame from './components/PageFrame';
import { OfflineLine, UpdateLine } from './components/StatusLines';
import { thisPcShown } from './lib/device';
import { useLaunchNavigation } from './lib/launch';
import { useTrayService } from './lib/trayService';
import About from './pages/About';
import Calendar from './pages/Calendar';
import Series from './pages/Series';
import ThisPc from './pages/ThisPc';

// RW.MENU.PAGES-IN-HAMBURGER: Series settings, This PC and About sit in the calendar's frame (PageFrame), so the hamburger
// menu and its button are on every page. A phone or a tablet has no This PC: /pc there goes to the calendar.
//
// PWA.SERVICE.EXIT.RW: while a window of the app is open on a PC it holds the local service's tray link (src/lib/trayService.ts),
// which brings the app back after the tray's Exit; a phone or a tablet has no local service, so it opens none.
export default function App() {
  useLaunchNavigation();
  useTrayService(thisPcShown());
  return (
    <div className="shell">
      <Nav />
      <main>
        <UpdateLine />
        <OfflineLine />
        <Routes>
          <Route path="/" element={<Calendar />} />
          <Route path="/series" element={<PageFrame title="Series settings"><Series /></PageFrame>} />
          <Route path="/pc" element={thisPcShown() ? <PageFrame title="This PC"><ThisPc /></PageFrame> : <Navigate to="/" replace />} />
          <Route path="/about" element={<PageFrame title="About"><About /></PageFrame>} />
          <Route path="*" element={<Calendar />} />
        </Routes>
      </main>
    </div>
  );
}
