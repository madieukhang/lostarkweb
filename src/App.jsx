import { useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AddToListModal from './components/AddToListModal';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import Stats from './pages/Stats';

function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center pt-16 text-center">
      <div>
        <h1 className="text-4xl font-bold text-white">404</h1>
        <p className="mt-2 text-zinc-400">Trang không tồn tại.</p>
      </div>
    </main>
  );
}

export default function App() {
  const [addModal, setAddModal] = useState({
    open: false,
    initialName: '',
    initialType: 'black',
    openKey: 0,
  });

  const openAddModal = ({ name = '', type = 'black' } = {}) => {
    setAddModal((prev) => ({
      open: true,
      initialName: String(name || ''),
      initialType: ['black', 'watch', 'white'].includes(type) ? type : 'black',
      openKey: prev.openKey + 1,
    }));
  };

  const closeAddModal = () => {
    setAddModal((prev) => ({ ...prev, open: false }));
  };

  return (
    <>
      <Navbar onOpenAddModal={() => openAddModal()} />
      <Routes>
        <Route path="/" element={<Home onReportCharacter={(name, type) => openAddModal({ name, type })} />} />
        <Route path="/c/:name" element={<Home onReportCharacter={(name, type) => openAddModal({ name, type })} />} />
        <Route path="/stats" element={<Stats onReportCharacter={(name, type) => openAddModal({ name, type })} />} />
        <Route path="/blacklist" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      <AddToListModal
        open={addModal.open}
        openKey={addModal.openKey}
        initialName={addModal.initialName}
        initialType={addModal.initialType}
        onClose={closeAddModal}
      />
    </>
  );
}
