const profileNames = {
  'employee-1': 'Employee 1',
  'employee-2': 'Employee 2',
  'employee-3': 'Employee 3',
  'employee-4': 'Employee 4',
};

const selectedProfileId = new URLSearchParams(window.location.search).get('profile');
const employeeName = profileNames[selectedProfileId] || 'Employee';

document.getElementById('selected-employee').textContent = employeeName;
document.getElementById('employee-id').value = selectedProfileId || '';

document.getElementById('employee-login-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const params = new URLSearchParams({ role: 'employee', profile: selectedProfileId || '' });
  window.location.assign(`dashboard.html?${params.toString()}`);
});
