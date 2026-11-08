// Script to create users in Supabase Auth + users table
const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://gyttsftsqxapggejnnel.supabase.co';
const SUPABASE_SERVICE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5dHRzZnRzcXhhcGdnZWpubmVsIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5NDEwODA5NCwiZXhwIjoyMTA5Njg0MDk0fQ.tJIiyudlcoPYeuEH1im5eZkni5OWoLbayNHQmClWaoQ';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

const users = [
  {
    email: 'admin@uth.edu.vn',
    password: 'admin123',
    name: 'Admin UTH-TV',
    role: 'ADMIN',
    department: 'TECHNICAL',
    base_salary: 8000000,
    bank_number: '0123456789',
    bank_name: 'Vietcombank',
    bank_holder: 'ADMIN UTH TV'
  },
  {
    email: 'phuocanh@uth.edu.vn',
    password: 'admin123',
    name: 'Phước Anh',
    role: 'TEAM_LEAD',
    department: 'CONTENT',
    base_salary: 5000000,
    bank_number: '9876543210',
    bank_name: 'Techcombank',
    bank_holder: 'PHUOC ANH'
  }
];

async function createUsers() {
  console.log('🔵 Creating users in Supabase...\n');

  for (const user of users) {
    console.log(`📧 Creating user: ${user.email}`);
    
    try {
      // 1. Create auth user
      const { data: authData, error: authError } = await supabase.auth.admin.createUser({
        email: user.email,
        password: user.password,
        email_confirm: true
      });

      if (authError) {
        console.error(`❌ Auth error for ${user.email}:`, authError.message);
        continue;
      }

      console.log(`✅ Auth user created with ID: ${authData.user.id}`);

      // 2. Insert into users table
      const { error: dbError } = await supabase
        .from('users')
        .insert({
          id: authData.user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          department: user.department,
          base_salary: user.base_salary,
          bank_number: user.bank_number,
          bank_name: user.bank_name,
          bank_holder: user.bank_holder,
          active: true
        });

      if (dbError) {
        console.error(`❌ DB error for ${user.email}:`, dbError.message);
      } else {
        console.log(`✅ User record created in database\n`);
      }
    } catch (error) {
      console.error(`❌ Failed to create ${user.email}:`, error);
    }
  }

  console.log('🎉 Done! Users created successfully.');
}

createUsers().catch(console.error);
