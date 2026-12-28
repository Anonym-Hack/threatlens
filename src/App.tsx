import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { AppShell } from './components/AppShell';
import Home from './pages/Home';
import Detect from './pages/Detect';
import AnalyzeFile from './pages/AnalyzeFile';
import GenerateImage from './pages/GenerateImage';
import GenerateVideo from './pages/GenerateVideo';
import History from './pages/History';
import Dashboard from './pages/Dashboard';
import Technology from './pages/Technology';
import ModelCard from './pages/ModelCard';
import Settings from './pages/Settings';
import Report from './pages/Report';
import TextToSpeech from './pages/TextToSpeech';

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<Home />} />
            <Route path="/detect" element={<Detect />} />
            <Route path="/analyze" element={<AnalyzeFile />} />
            <Route path="/generate/image" element={<GenerateImage />} />
            <Route path="/generate/video" element={<GenerateVideo />} />
            <Route path="/history" element={<History />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/technology" element={<Technology />} />
            <Route path="/model" element={<ModelCard />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/report/:id" element={<Report />} />
            <Route path="/tts" element={<TextToSpeech />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}
