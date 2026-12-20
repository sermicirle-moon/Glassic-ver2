import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import axios from 'axios';
import AdminSidebar from './AdminSidebar';
import ClassManagementView from './ClassManagementView';
import ScheduleManagementView from './ScheduleManagementView';
import TeacherManagementView from './TeacherManagementView';
import StudentManagementView from './StudentManagementView';
import InvoiceManagementView from './InvoiceManagementView';
import AdminManagementView from './AdminManagementView';
import OverviewView from './OverviewView';
import { AdminOverdueModal } from '../common/OverdueInvoiceModals';
import { isSuperAdmin } from '../../utils/roles';

const AdminDashboard = ({ currentUser }) => {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('classes');
  const superAdmin = isSuperAdmin(currentUser?.role);
  const [overdueInvoices, setOverdueInvoices] = useState([]);
  const [showOverdueModal, setShowOverdueModal] = useState(false);

  // Kiểm tra hóa đơn quá hạn >= 2 ngày cho Admin (Mức 2: cảnh báo, Mức 3: >= 3 ngày cần xử lý gia hạn / cho nghỉ học)
  useEffect(() => {
    const fetchOverdueForAdmin = async () => {
      try {
        const { data } = await axios.get('/api/users/invoices', {
          params: { status: 'UNPAID' },
        });
        const flagged = (data || []).filter((inv) => (inv.overdueDays || 0) >= 2);
        setOverdueInvoices(flagged);
        if (flagged.length > 0) {
          const dismissKey = `glassic_admin_overdue_dismissed_${currentUser?.userId || 'admin'}`;
          const alreadyDismissed =
            typeof window !== 'undefined' && sessionStorage.getItem(dismissKey) === '1';
          if (!alreadyDismissed) {
            setShowOverdueModal(true);
          }
        }
      } catch {
        // ignore
      }
    };

    fetchOverdueForAdmin();
  }, [currentUser?.userId]);

  const handleCloseOverdueModal = () => {
    setShowOverdueModal(false);
    if (typeof window !== 'undefined') {
      sessionStorage.setItem(
        `glassic_admin_overdue_dismissed_${currentUser?.userId || 'admin'}`,
        '1'
      );
    }
  };

  const handleAdminInvoiceUpdated = (updated) => {
    setOverdueInvoices((prev) =>
      prev
        .map((inv) => (inv.id === updated.id ? updated : inv))
        .filter((inv) => inv.status === 'UNPAID' && (inv.overdueDays || 0) >= 2)
    );
  };

  useEffect(() => {
    if (router.query.tab) {
      if (router.query.tab === 'admins' && !superAdmin) {
        setActiveTab('classes');
        return;
      }
      setActiveTab(router.query.tab);
    }
  }, [router.query.tab, superAdmin]);

  const handleTabChange = (tabId) => {
    if (tabId === 'admins' && !superAdmin) return;
    setActiveTab(tabId);
    router.push(`/?tab=${tabId}`, undefined, { shallow: true });
  };

  const renderActiveView = () => {
    switch (activeTab) {
      case 'classes':
        return <ClassManagementView />;
      case 'schedules':
        return <ScheduleManagementView />;
      case 'teachers':
        return <TeacherManagementView />;
      case 'students':
        return <StudentManagementView />;
      case 'invoices':
        return <InvoiceManagementView />;
      case 'admins':
        return superAdmin ? (
          <AdminManagementView currentUser={currentUser} />
        ) : (
          <ClassManagementView />
        );
      case 'overview':
      default:
        return <OverviewView currentUser={currentUser} setActiveTab={handleTabChange} />;
    }
  };

  return (
    <div className="container-fluid py-4 px-4">
      <div className="row g-4">
        {/* Menu bên trái gọn gàng (~220px - 250px) */}
        <div className="col-12 col-md-3 col-xl-2">
          <AdminSidebar
            activeTab={activeTab}
            setActiveTab={handleTabChange}
            currentUser={currentUser}
          />
        </div>

        {/* Phân hệ quản lý bên phải */}
        <div className="col-12 col-md-9 col-xl-10">
          {overdueInvoices.length > 0 && (
            <div
              className={`alert ${
                overdueInvoices.some((i) => (i.overdueDays || 0) >= 3)
                  ? 'alert-danger'
                  : 'alert-warning'
              } d-flex flex-wrap justify-content-between align-items-center gap-2 py-2 px-3 mb-3 small`}
            >
              <div>
                <strong>Cảnh báo học phí quá hạn:</strong> Có{' '}
                <strong>{overdueInvoices.filter((i) => (i.overdueDays || 0) >= 3).length}</strong> hóa đơn quá hạn{' '}
                <strong>≥ 3 ngày</strong> (cần xem xét gia hạn / cho nghỉ học) và{' '}
                <strong>{overdueInvoices.filter((i) => (i.overdueDays || 0) === 2).length}</strong> hóa đơn quá hạn{' '}
                <strong>ngày thứ 2</strong>.
              </div>
              <button
                type="button"
                onClick={() => setShowOverdueModal(true)}
                className="btn btn-dark btn-sm py-1 px-3"
                style={{ fontSize: '12px' }}
              >
                Xem & Xử lý ngay
              </button>
            </div>
          )}
          {renderActiveView()}
        </div>
      </div>

      {showOverdueModal && overdueInvoices.length > 0 && (
        <AdminOverdueModal
          invoices={overdueInvoices}
          onClose={handleCloseOverdueModal}
          onInvoiceUpdated={handleAdminInvoiceUpdated}
          onGoToInvoices={() => {
            handleCloseOverdueModal();
            handleTabChange('invoices');
          }}
        />
      )}
    </div>
  );
};

export default AdminDashboard;
