import React, { useState } from 'react';
import Sidebar from '../components/Sidebar';
import HeaderTabs from '../components/HeaderTabs';
import StatsCard from '../components/StatsCard';
import SearchBar from '../components/SearchBar';
import SitesTable from '../components/SitesTable';
import AddSiteModal from '../components/AddSiteModal';
import Dashboard from './Dashboard';

const SitesManagement = () => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('All');
  const [selectedSite, setSelectedSite] = useState(null);
  const [showDashboard, setShowDashboard] = useState(false);
  
  const [sites, setSites] = useState([
    {
      id: 1,
      siteId: 'WEB001',
      siteUrl: 'https://example.com',
      scanStatus: 'COMPLETED',
      type: 'ROOT',
      version: '1.0',
      owner: 'Mahendran',
      created: '06/08/2025 13:58:27',
      updated: '06/08/2025 13:58:57',
      status: 'PUBLISHED'
    },
    {
      id: 2,
      siteId: 'WEB002',
      siteUrl: 'https://shop.example.com',
      scanStatus: 'RUNNING',
      type: 'SUB DOMAIN',
      version: '1.2',
      owner: 'Sudha',
      created: '04/08/2025 12:15:37',
      updated: '04/08/2025 12:17:47',
      status: 'PUBLISHED'
    },
    {
      id: 3,
      siteId: 'WEB003',
      siteUrl: 'https://api.example.com',
      scanStatus: 'PENDING',
      type: 'SUB DOMAIN',
      version: '2.0',
      owner: 'Mohamed',
      created: '30/07/2025 15:30:20',
      updated: '30/07/2025 15:31:22',
      status: 'PENDING'
    },
    {
      id: 4,
      siteId: 'WEB004',
      siteUrl: 'https://blog.example.com',
      scanStatus: 'FAILED',
      type: 'SUB DOMAIN',
      version: '1.0',
      owner: 'Eswarth',
      created: '14/07/2025 16:47:16',
      updated: '14/07/2025 16:47:16',
      status: 'PUBLISHED'
    },
    {
      id: 5,
      siteId: 'WEB005',
      siteUrl: 'https://dashboard.example.com',
      scanStatus: 'SCHEDULED',
      type: 'SUB DOMAIN',
      version: '1.5',
      owner: 'Atreus',
      created: '29/05/2025 10:43:17',
      updated: '29/05/2025 10:47:17',
      status: 'PUBLISHED'
    }
  ]);

  const [formData, setFormData] = useState({
    siteUrl: '',
    version: '',
    ownerName: '',
    ownerEmail: '',
    type: 'ROOT'
  });

  const handleAddSite = () => {
    if (formData.siteUrl && formData.version && formData.ownerName) {
      const newSite = {
        id: sites.length + 1,
        siteId: `WEB${String(sites.length + 1).padStart(3, '0')}`,
        siteUrl: formData.siteUrl,
        scanStatus: 'PENDING',
        type: formData.type,
        version: formData.version,
        owner: formData.ownerName,
        created: new Date().toLocaleString('en-GB', { 
          day: '2-digit', 
          month: '2-digit', 
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false
        }).replace(',', ''),
        updated: new Date().toLocaleString('en-GB', { 
          day: '2-digit', 
          month: '2-digit', 
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false
        }).replace(',', ''),
        status: 'PENDING'
      };
      
      setSites([...sites, newSite]);
      setShowAddModal(false);
      setFormData({
        siteUrl: '',
        version: '',
        ownerName: '',
        ownerEmail: '',
        type: 'ROOT'
      });
    }
  };

  const handleViewDetails = (site) => {
    setSelectedSite(site);
    setShowDashboard(true);
  };

  const handleBackToSites = () => {
    setShowDashboard(false);
    setSelectedSite(null);
  };

  const filteredSites = sites.filter(site => {
    const matchesSearch = site.siteUrl.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         site.siteId.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         site.owner.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterStatus === 'All' || site.status === filterStatus;
    return matchesSearch && matchesFilter;
  });

  const stats = {
    total: sites.length,
    published: sites.filter(s => s.status === 'PUBLISHED').length,
    pending: sites.filter(s => s.status === 'PENDING').length
  };

  // Show Dashboard if selected
  if (showDashboard && selectedSite) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Sidebar />
        <div className="ml-48">
          {/* Back button */}
          <div className="p-6 bg-white border-b border-gray-200">
            <button
              onClick={handleBackToSites}
              className="flex items-center gap-2 text-indigo-600 hover:text-indigo-800 font-medium"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Back to Sites
            </button>
          </div>
          <Dashboard />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Sidebar />

      <div className="ml-48 p-6">
        <div className="mb-6">
          <h1 className="text-2xl font-normal text-gray-400 mb-6">Sites Management</h1>
          
          <HeaderTabs />
          <StatsCard stats={stats} />
          <SearchBar 
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            filterStatus={filterStatus}
            setFilterStatus={setFilterStatus}
            onAddClick={() => setShowAddModal(true)}
          />
          <SitesTable 
            sites={filteredSites}
            onViewDetails={handleViewDetails}
          />

          <div className="mt-4 text-sm text-gray-600 text-right">
            Page 1 of 1
          </div>
        </div>
      </div>

      <AddSiteModal 
        showModal={showAddModal}
        onClose={() => setShowAddModal(false)}
        formData={formData}
        setFormData={setFormData}
        onSubmit={handleAddSite}
      />
    </div>
  );
};

export default SitesManagement;