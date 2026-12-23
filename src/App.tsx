import { Navigate, Route, Routes } from 'react-router';
import Nav from './components/Nav';
import PageFrame from './components/PageFrame';
import { OfflineLine, UpdateLine } from './components/StatusLines';
import { thisPcShown } from './lib/device';
import { useLaunchNavigation } from './lib/launch';
import About from './pages/About';
import Calendar from './pages/Calendar';
import Series from './pages/Series';
import ThisPc from './pages/ThisPc';

// RW.MENU.PAGES-IN-HAMBURGER: Series settings, This PC and About sit in the calendar's frame (PageFrame), so the hamburger
// menu and its button are on every page. A phone or a tablet has no This PC: /pc there goes to the calendar.
export default function App() {
  useLaunchNavigation();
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
