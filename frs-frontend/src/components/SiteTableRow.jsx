import React, { useState } from 'react';
import { MoreVertical, Eye, Edit, Trash2 } from 'lucide-react';

const SiteTableRow = ({ site, index, onViewDetails }) => {
  const [showDropdown, setShowDropdown] = useState(false);

  const getScanStatusColor = (status) => {
    const colors = {
      'COMPLETED': 'bg-green-100 text-green-700',
      'RUNNING': 'bg-blue-100 text-blue-700',
      'FAILED': 'bg-red-100 text-red-700',
      'PENDING': 'bg-yellow-100 text-yellow-700',
      'SCHEDULED': 'bg-purple-100 text-purple-700'
    };
    return colors[status] || 'bg-gray-100 text-gray-700';
  };

  const getStatusColor = (status) => {
    return status === 'PUBLISHED' 
      ? 'bg-green-100 text-green-700' 
      : 'bg-yellow-100 text-yellow-700';
  };

  return (
    <tr className={`hover:bg-gray-50 ${index % 2 === 1 ? 'bg-blue-50' : 'bg-white'}`}>
      <td className="px-4 py-3 text-sm text-gray-700">{index + 1}</td>
      <td className="px-4 py-3 text-sm text-gray-700">{site.siteId}</td>
      <td className="px-4 py-3 text-sm text-blue-600 hover:underline cursor-pointer">
        {site.siteUrl}
      </td>
      <td className="px-4 py-3">
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getScanStatusColor(site.scanStatus)}`}>
          {site.scanStatus}
        </span>
      </td>
      <td className="px-4 py-3 text-sm text-gray-700">{site.type}</td>
      <td className="px-4 py-3 text-sm text-gray-700">{site.version}</td>
      <td className="px-4 py-3 text-sm text-gray-700">{site.owner}</td>
      <td className="px-4 py-3 text-sm text-gray-600">{site.created}</td>
      <td className="px-4 py-3 text-sm text-gray-600">{site.updated}</td>
      <td className="px-4 py-3">
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(site.status)}`}>
          {site.status}
        </span>
      </td>
      <td className="px-4 py-3 relative">
        <div className="flex gap-2">
          <button 
            onClick={() => setShowDropdown(!showDropdown)}
            className="p-1 hover:bg-gray-100 rounded"
          >
            <MoreVertical className="w-4 h-4 text-gray-600" />
          </button>
        </div>

        {/* Dropdown Menu */}
        {showDropdown && (
          <>
            {/* Backdrop to close dropdown */}
            <div 
              className="fixed inset-0 z-10" 
              onClick={() => setShowDropdown(false)}
            />
            
            {/* Dropdown content */}
            <div className="absolute right-0 mt-1 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-20">
              <button
                onClick={() => {
                  setShowDropdown(false);
                  onViewDetails(site);
                }}
                className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2"
              >
                <Eye className="w-4 h-4" />
                Show Details
              </button>
              <button
                onClick={() => {
                  setShowDropdown(false);
                  // Add edit functionality here
                  console.log('Edit:', site);
                }}
                className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2"
              >
                <Edit className="w-4 h-4" />
                Edit Site
              </button>
              <button
                onClick={() => {
                  setShowDropdown(false);
                  // Add delete functionality here
                  console.log('Delete:', site);
                }}
                className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                Delete Site
              </button>
            </div>
          </>
        )}
      </td>
    </tr>
  );
};

export default SiteTableRow;