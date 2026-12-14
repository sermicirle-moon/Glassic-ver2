import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import AdminSidebar from './AdminSidebar';
import ClassManagementView from './ClassManagementView';
import ScheduleManagementView from './ScheduleManagementView';
import TeacherManagementView from './TeacherManagementView';
import StudentManagementView from './StudentManagementView';
import InvoiceManagementView from './InvoiceManagementView';
import AdminManagementView from './AdminManagementView';
import OverviewView from './OverviewView';
import { isSuperAdmin } from '../../utils/roles';

const AdminDashboard = ({ currentUser }) => {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('classes');
  const superAdmin = isSuperAdmin(currentUser?.role);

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
          {renderActiveView()}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
