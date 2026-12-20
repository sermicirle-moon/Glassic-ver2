import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import TeacherSidebar from './TeacherSidebar';
import TeacherProfileView from './TeacherProfileView';
import TeacherClassListView from './TeacherClassListView';
import TeacherAttendanceView from './TeacherAttendanceView';
import TeacherGradesView from './TeacherGradesView';
import TeacherPostsView from './TeacherPostsView';
import TeacherAnalyticsView from './TeacherAnalyticsView';

const TeacherDashboard = ({ currentUser }) => {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('profile');

  useEffect(() => {
    if (router.query.tab) {
      setActiveTab(router.query.tab);
    }
  }, [router.query.tab]);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    router.push(`/?tab=${tabId}`, undefined, { shallow: true });
  };

  const renderActiveView = () => {
    switch (activeTab) {
      case 'classes':
        return <TeacherClassListView />;
      case 'attendance':
        return <TeacherAttendanceView />;
      case 'grades':
        return <TeacherGradesView />;
      case 'posts':
        return <TeacherPostsView />;
      case 'analytics':
        return <TeacherAnalyticsView />;
      case 'profile':
      default:
        return <TeacherProfileView currentUser={currentUser} />;
    }
  };

  return (
    <div
      className="container-fluid py-4 px-4"
      style={{
        background:
          'radial-gradient(circle at 8% 0%, rgba(186, 221, 247, 0.42) 0%, rgba(186, 221, 247, 0) 42%), radial-gradient(circle at 96% 12%, rgba(208, 232, 250, 0.45) 0%, rgba(208, 232, 250, 0) 38%), linear-gradient(180deg, #F3F9FE 0%, #F8FBFF 52%, #EFF6FC 100%)',
      }}
    >
      <div className="row g-4">
        <div className="col-12 col-md-3 col-xl-2">
          <TeacherSidebar activeTab={activeTab} setActiveTab={handleTabChange} />
        </div>

        <div className="col-12 col-md-9 col-xl-10">
          {renderActiveView()}
        </div>
      </div>
    </div>
  );
};

export default TeacherDashboard;