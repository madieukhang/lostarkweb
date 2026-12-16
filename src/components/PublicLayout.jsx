import { useState } from 'react';
import AddToListModal from './AddToListModal';
import Navbar from './Navbar';

export default function PublicLayout({ children }) {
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
      {typeof children === 'function' ? children({ openAddModal }) : children}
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
