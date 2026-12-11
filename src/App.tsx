import { Route, Routes } from 'react-router';
import Nav from './components/Nav';
import { OfflineLine, UpdateLine } from './components/StatusLines';
import { useLaunchNavigation } from './lib/launch';
import About from './pages/About';
import Calendar from './pages/Calendar';
import Series from './pages/Series';
import ThisPc from './pages/ThisPc';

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
          <Route path="/series" element={<Series />} />
          <Route path="/pc" element={<ThisPc />} />
          <Route path="/about" element={<About />} />
          <Route path="*" element={<Calendar />} />
        </Routes>
      </main>
    </div>
  );
}
