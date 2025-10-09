// Dashboard.jsx
import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Download, Copy, RefreshCw, X, Search, AlertTriangle, Shield, Clock, ChevronRight, CheckCircle2, XCircle } from 'lucide-react';

const formatDate = (dateString, formatStr = 'MMM d, yyyy • HH:mm') => {
  if (!dateString) return 'N/A';
  
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return 'Invalid Date';
  
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const month = months[date.getMonth()];
  const day = date.getDate();
  const year = date.getFullYear();
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  
  if (formatStr === 'MMM d, yyyy • HH:mm') {
    return `${month} ${day}, ${year} • ${hours}:${minutes}`;
  } else if (formatStr === 'MMM d, yyyy') {
    return `${month} ${day}, ${year}`;
  } else if (formatStr === 'MMM d, yyyy HH:mm') {
    return `${month} ${day}, ${year} ${hours}:${minutes}`;
  }
  return date.toLocaleString();
};

const CATEGORY_COLORS = {
  Essential: '#0ea5a4',
  Analytics: '#4f46e5',
  Advertising: '#fb7185',
  Functional: '#f59e0b',
  Security: '#10b981',
  Necessary: '#0ea5a4',
  Performance: '#8b5cf6',
  Other: '#6b7280'
};

const CookieScanDashboard = ({
  scanResult,
  onRescan = (url) => console.log('Rescan:', url),
  onExportCSV = (sr) => console.log('Export CSV:', sr),
  onCopyJSON = (sr) => console.log('Copy JSON:', sr),
  onCookieClick = (c) => console.log('Cookie clicked:', c)
}) => {
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCookie, setSelectedCookie] = useState(null);
  const [filterSecure, setFilterSecure] = useState(null);
  const [filterHttpOnly, setFilterHttpOnly] = useState(null);
  const [showBanner, setShowBanner] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 6;

  // Loading state
  if (!scanResult) {
    return (
      <div className="min-h-screen bg-white p-4 md:p-8 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mb-4"></div>
          <p className="text-gray-600 text-lg">Loading scan results...</p>
        </div>
      </div>
    );
  }

  // Ensure cookies array exists
  const cookies = scanResult.cookies || [];
  const summaryByCategory = scanResult.summaryByCategory || {};
  const platformsDetected = scanResult.platformsDetected || [];

  const riskScore = useMemo(() => {
    if (cookies.length === 0) return 100;
    
    try {
      const advertisingCount = summaryByCategory.Advertising || 0;
      const insecureCount = cookies.filter(c => !c.secure).length;
      
      // Safe URL parsing
      let thirdPartyCount = 0;
      try {
        const hostname = new URL(scanResult.url).hostname;
        thirdPartyCount = cookies.filter(c => !c.domain.includes(hostname)).length;
      } catch (e) {
        console.error('URL parsing error:', e);
      }
      
      const score = Math.max(0, 100 - (advertisingCount * 8) - (insecureCount * 12) - (thirdPartyCount * 5));
      return Math.round(score);
    } catch (error) {
      console.error('Risk score calculation error:', error);
      return 50; // Default score
    }
  }, [scanResult, cookies, summaryByCategory]);

  const riskLevel = riskScore >= 70 ? 'Low' : riskScore >= 40 ? 'Medium' : 'High';

  const filteredCookies = useMemo(() => {
    return cookies.filter(cookie => {
      const matchesCategory = !selectedCategory || cookie.category === selectedCategory;
      const matchesSearch = !searchTerm || 
        (cookie.name && cookie.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (cookie.domain && cookie.domain.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (cookie.vendor && cookie.vendor.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchesSecure = filterSecure === null || cookie.secure === filterSecure;
      const matchesHttpOnly = filterHttpOnly === null || cookie.httpOnly === filterHttpOnly;
      return matchesCategory && matchesSearch && matchesSecure && matchesHttpOnly;
    });
  }, [cookies, selectedCategory, searchTerm, filterSecure, filterHttpOnly]);

  const totalPages = Math.ceil(filteredCookies.length / itemsPerPage);
  const paginatedCookies = filteredCookies.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const categoryData = Object.entries(summaryByCategory).map(([name, value]) => ({
    name,
    value,
    color: CATEGORY_COLORS[name] || '#6b7280'
  }));

  // Calculate party distribution safely
  let firstPartyCount = 0;
  let thirdPartyCount = 0;
  try {
    const hostname = new URL(scanResult.url).hostname;
    firstPartyCount = cookies.filter(c => c.domain && c.domain.includes(hostname)).length;
    thirdPartyCount = cookies.length - firstPartyCount;
  } catch (e) {
    console.error('Party calculation error:', e);
    firstPartyCount = cookies.length;
  }

  const partyData = [
    { name: 'First-party', value: firstPartyCount, color: '#10b981' },
    { name: 'Third-party', value: thirdPartyCount, color: '#ef4444' }
  ];

  const securityData = [
    { name: 'Secure', value: cookies.filter(c => c.secure).length },
    { name: 'Insecure', value: cookies.filter(c => !c.secure).length }
  ];

  const handleExportCSV = () => {
    try {
      const headers = ['Name', 'Category', 'Domain', 'Expires', 'Secure', 'HttpOnly', 'Vendor', 'Purpose'];
      const rows = cookies.map(c => [
        c.name || '',
        c.category || '',
        c.domain || '',
        c.expires || 'session',
        c.secure || false,
        c.httpOnly || false,
        c.vendor || '',
        c.purpose || ''
      ]);
      const csv = [headers, ...rows].map(row => row.join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cookie-scan-${new Date().getTime()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      alert('CSV exported successfully!');
    } catch (error) {
      console.error('CSV export error:', error);
      alert('Failed to export CSV');
    }
  };

  const handleCopyJSON = () => {
    try {
      navigator.clipboard.writeText(JSON.stringify(scanResult, null, 2));
      alert('JSON copied to clipboard!');
    } catch (error) {
      console.error('Copy error:', error);
      alert('Failed to copy JSON');
    }
  };

  const formatExpiry = (expires) => {
    if (!expires || expires === 'session') return 'Session';
    
    // If it's a timestamp (number)
    if (typeof expires === 'number') {
      return formatDate(new Date(expires * 1000).toISOString(), 'MMM d, yyyy');
    }
    
    // If it's already a date string
    return formatDate(expires, 'MMM d, yyyy');
  };

  return (
    <div className="min-h-screen bg-white p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {showBanner && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-2xl p-4 shadow-lg flex items-center justify-between"
          >
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6" />
              <span className="font-semibold">Scan complete — {scanResult.totalCookies || cookies.length} cookies found</span>
            </div>
            <button onClick={() => setShowBanner(false)} className="hover:bg-white/20 p-1 rounded">
              <X className="w-5 h-5" />
            </button>
          </motion.div>
        )}

        <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Scanned: {scanResult.url}</h1>
            <p className="text-gray-600 flex items-center gap-2">
              <Clock className="w-4 h-4" />
              Scanned on {formatDate(scanResult.scannedAt)} UTC
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <button 
              onClick={() => onRescan(scanResult.url)} 
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors shadow-sm"
            >
              <RefreshCw className="w-4 h-4" />
              Re-scan
            </button>
            <button 
              onClick={handleExportCSV} 
              className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
            <button 
              onClick={handleCopyJSON} 
              className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Copy className="w-4 h-4" />
              Copy JSON
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
            <div className="text-gray-600 text-sm mb-2">Total Cookies</div>
            <div className="text-4xl font-bold text-gray-900">{scanResult.totalCookies || cookies.length}</div>
          </div>
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
            <div className="text-gray-600 text-sm mb-2">Platforms Detected</div>
            <div className="text-4xl font-bold text-gray-900">{platformsDetected.length}</div>
            <div className="text-xs text-gray-500 mt-2 truncate">
              {platformsDetected.length > 0 ? platformsDetected.join(', ') : 'None detected'}
            </div>
          </div>
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
            <div className="text-gray-600 text-sm mb-2">Privacy Score</div>
            <div className="flex items-baseline gap-2">
              <div className="text-4xl font-bold text-gray-900">{riskScore}</div>
              <div className="text-gray-600">/100</div>
            </div>
            <div className="text-xs text-gray-500 mt-2">Higher is better</div>
          </div>
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
            <div className="text-gray-600 text-sm mb-2">Risk Level</div>
            <div className="flex items-center gap-2">
              {riskLevel === 'Low' && <Shield className="w-6 h-6 text-green-500" />}
              {riskLevel === 'Medium' && <AlertTriangle className="w-6 h-6 text-yellow-500" />}
              {riskLevel === 'High' && <AlertTriangle className="w-6 h-6 text-red-500" />}
              <span className={`text-2xl font-bold ${riskLevel === 'Low' ? 'text-green-600' : riskLevel === 'Medium' ? 'text-yellow-600' : 'text-red-600'}`}>
                {riskLevel}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Cookies by Category</h3>
            {categoryData.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={categoryData} layout="vertical">
                    <XAxis type="number" />
                    <YAxis dataKey="name" type="category" width={100} />
                    <Tooltip />
                    <Bar 
                      dataKey="value" 
                      radius={[0, 8, 8, 0]} 
                      onClick={(data) => setSelectedCategory(data.name === selectedCategory ? null : data.name)} 
                      className="cursor-pointer"
                    >
                      {categoryData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                {selectedCategory && (
                  <div className="mt-3 text-sm text-gray-600">
                    Filtered by: <span className="font-semibold">{selectedCategory}</span>
                    <button onClick={() => setSelectedCategory(null)} className="ml-2 text-indigo-600 hover:text-indigo-700">Clear filter</button>
                  </div>
                )}
              </>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-gray-500">
                No category data available
              </div>
            )}
          </div>

          <div className="space-y-6">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Party Distribution</h3>
              {cookies.length > 0 ? (
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={partyData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={5} dataKey="value">
                      {partyData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[200px] flex items-center justify-center text-gray-500">
                  No data available
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Security Status</h3>
              {cookies.length > 0 ? (
                <ResponsiveContainer width="100%" height={150}>
                  <BarChart data={securityData}>
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="value" fill="#4f46e5" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[150px] flex items-center justify-center text-gray-500">
                  No data available
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input 
                type="text" 
                placeholder="Search cookies by name, domain, or vendor..." 
                value={searchTerm} 
                onChange={(e) => setSearchTerm(e.target.value)} 
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent" 
              />
            </div>
            <div className="flex gap-2 flex-wrap">
              <select 
                value={filterSecure === null ? '' : filterSecure.toString()} 
                onChange={(e) => setFilterSecure(e.target.value === '' ? null : e.target.value === 'true')} 
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">All Security</option>
                <option value="true">Secure</option>
                <option value="false">Insecure</option>
              </select>
              <select 
                value={filterHttpOnly === null ? '' : filterHttpOnly.toString()} 
                onChange={(e) => setFilterHttpOnly(e.target.value === '' ? null : e.target.value === 'true')} 
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">All HttpOnly</option>
                <option value="true">HttpOnly</option>
                <option value="false">Not HttpOnly</option>
              </select>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Name</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Category</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Domain</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Expires</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Security</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Vendor</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {paginatedCookies.length > 0 ? (
                  paginatedCookies.map((cookie, idx) => (
                    <tr key={idx} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <button 
                          onClick={() => { setSelectedCookie(cookie); onCookieClick(cookie); }} 
                          className="text-indigo-600 hover:text-indigo-900 font-medium"
                        >
                          {cookie.name || 'Unknown'}
                        </button>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span 
                          className="px-3 py-1 rounded-full text-xs font-semibold text-white" 
                          style={{ backgroundColor: CATEGORY_COLORS[cookie.category] || '#6b7280' }}
                        >
                          {cookie.category || 'Other'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">{cookie.domain || 'N/A'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                        {formatExpiry(cookie.expires)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex gap-2">
                          {cookie.secure ? 
                            <CheckCircle2 className="w-4 h-4 text-green-500" title="Secure" /> : 
                            <XCircle className="w-4 h-4 text-red-500" title="Not Secure" />
                          }
                          {cookie.httpOnly && <Shield className="w-4 h-4 text-blue-500" title="HttpOnly" />}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">{cookie.vendor || '—'}</td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <button 
                          onClick={() => { setSelectedCookie(cookie); onCookieClick(cookie); }} 
                          className="text-indigo-600 hover:text-indigo-900 flex items-center gap-1"
                        >
                          View <ChevronRight className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="7" className="px-6 py-8 text-center text-gray-500">
                      No cookies found matching your filters
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
              <div className="text-sm text-gray-600">
                Showing {(currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, filteredCookies.length)} of {filteredCookies.length} cookies
              </div>
              <div className="flex gap-2">
                <button 
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))} 
                  disabled={currentPage === 1} 
                  className="px-3 py-1 border border-gray-300 rounded-lg hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <button 
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} 
                  disabled={currentPage === totalPages} 
                  className="px-3 py-1 border border-gray-300 rounded-lg hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>

        <AnimatePresence>
          {selectedCookie && (
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" 
              onClick={() => setSelectedCookie(null)}
            >
              <motion.div 
                initial={{ scale: 0.9, opacity: 0 }} 
                animate={{ scale: 1, opacity: 1 }} 
                exit={{ scale: 0.9, opacity: 0 }} 
                onClick={(e) => e.stopPropagation()} 
                className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-y-auto"
              >
                <div className="p-6 border-b border-gray-200 flex items-center justify-between">
                  <h2 className="text-2xl font-bold text-gray-900">{selectedCookie.name || 'Cookie Details'}</h2>
                  <button 
                    onClick={() => setSelectedCookie(null)} 
                    className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>
                <div className="p-6 space-y-4">
                  <div>
                    <div className="text-sm font-semibold text-gray-700 mb-1">Category</div>
                    <span 
                      className="px-3 py-1 rounded-full text-sm font-semibold text-white inline-block" 
                      style={{ backgroundColor: CATEGORY_COLORS[selectedCookie.category] || '#6b7280' }}
                    >
                      {selectedCookie.category || 'Other'}
                    </span>
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-gray-700 mb-1">Purpose</div>
                    <p className="text-gray-900">{selectedCookie.purpose || 'No description available'}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-sm font-semibold text-gray-700 mb-1">Domain</div>
                      <p className="text-gray-900">{selectedCookie.domain || 'N/A'}</p>
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-gray-700 mb-1">Vendor</div>
                      <p className="text-gray-900">{selectedCookie.vendor || '—'}</p>
                    </div>
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-gray-700 mb-2">Security Attributes</div>
                    <div className="flex flex-wrap gap-2">
                      <div className={`px-3 py-1 rounded-lg text-sm font-medium ${selectedCookie.secure ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                        {selectedCookie.secure ? '✓ Secure' : '✗ Not Secure'}
                      </div>
                      <div className={`px-3 py-1 rounded-lg text-sm font-medium ${selectedCookie.httpOnly ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                        {selectedCookie.httpOnly ? '✓ HttpOnly' : '✗ Not HttpOnly'}
                      </div>
                    </div>
                  </div>
                  <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <h4 className="font-semibold text-blue-900 mb-1">Plain English</h4>
                        <p className="text-sm text-blue-800">
                          {selectedCookie.category === 'Essential' || selectedCookie.category === 'Necessary' 
                            ? 'This cookie is essential for the website to work properly. It helps with core functionality.' 
                            : selectedCookie.category === 'Analytics' 
                            ? 'This cookie helps understand how visitors use the site by collecting anonymous data.' 
                            : selectedCookie.category === 'Advertising' 
                            ? 'This cookie is used to show you personalized ads based on your browsing behavior.' 
                            : selectedCookie.category === 'Functional' 
                            ? 'This cookie enhances your experience by remembering your preferences.' 
                            : 'This cookie supports website functionality and user experience.'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default CookieScanDashboard;