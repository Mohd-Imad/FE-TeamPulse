import React from 'react';
import { Building2 } from 'lucide-react';
import { getEntityConfigForCategory } from '../utils/constants';
import SelectDropdown from './SelectDropdown';

export function resolveCompanyIdForCategory(nextCategoryId, currentCompanyId, categories, companies) {
  const category = categories.find((c) => c.id === nextCategoryId);
  const config = getEntityConfigForCategory(category, companies);
  const validIds = new Set(config.companyList.map((c) => c.id));

  if (config.allowsStandalone) {
    return validIds.has(currentCompanyId) ? currentCompanyId : '';
  }
  if (validIds.has(currentCompanyId)) {
    return currentCompanyId;
  }
  return config.companyList[0]?.id || '';
}

export default function EntitySelect({
  categoryId,
  categories,
  companies,
  value,
  onChange,
  className = '',
  ariaLabel = 'Select Company',
}) {
  const category = categories.find((c) => c.id === categoryId);
  const config = getEntityConfigForCategory(category, companies);

  const options = [
    ...(config.allowsStandalone
      ? [{ value: '', label: 'Standalone POC (No Company)', dotColor: '#10b981' }]
      : []),
    ...config.companyList.map((c) => ({
      value: c.id,
      label: c.name,
      dotColor: c.color || '#6366f1',
    })),
  ];

  return (
    <SelectDropdown
      value={value}
      onChange={onChange}
      options={options}
      icon={Building2}
      ariaLabel={ariaLabel}
      triggerClassName={`w-full ${className}`}
    />
  );
}
