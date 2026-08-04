const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const Admin = require('../models/Admin');
const Teacher = require('../models/Teacher');
const Student = require('../models/Student');
const Standard = require('../models/Standard');
const Division = require('../models/Division');
const Settings = require('../models/Settings');

const seedDatabase = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB Connected for seeding...');

    // Seed Admin
    const existingAdmin = await Admin.findOne({ email: 'admin@school.com' });
    if (!existingAdmin) {
      await Admin.create({
        name: 'Admin',
        email: 'admin@school.com',
        password: 'admin123'
      });
      console.log('✅ Default admin created (admin@school.com / admin123)');
    }

    // Seed Standards (1-10)
    const stdMap = {};
    const standardNames = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];
    for (const name of standardNames) {
      let std = await Standard.findOne({ name });
      if (!std) {
        std = await Standard.create({ name });
      }
      stdMap[name] = std._id;
    }
    console.log('✅ Standards seeded (1-10)');

    // Seed Divisions (A-D)
    const divMap = {};
    const divisionNames = ['A', 'B', 'C', 'D'];
    for (const name of divisionNames) {
      let div = await Division.findOne({ name });
      if (!div) {
        div = await Division.create({ name });
      }
      divMap[name] = div._id;
    }
    console.log('✅ Divisions seeded (A-D)');

    // Seed Sample Teacher (Umesh Jadhav & Rahul)
    let teacherUmesh = await Teacher.findOne({ email: 'umesh@school.com' });
    if (!teacherUmesh) {
      teacherUmesh = await Teacher.create({
        fullName: 'Umesh Jadhav',
        email: 'umesh@school.com',
        mobile: '9876543210',
        password: 'teacher123',
        status: 'active',
        assignedClasses: [
          { standard: stdMap['5'], division: divMap['A'] },
          { standard: stdMap['5'], division: divMap['B'] },
          { standard: stdMap['6'], division: divMap['A'] }
        ]
      });
      console.log('✅ Sample Teacher created (umesh@school.com / teacher123)');
    }

    // Seed Sample Students for Standard 5-A, 5-B, and 6-A
    const sampleClasses = [
      { stdName: '5', divName: 'A' },
      { stdName: '5', divName: 'B' },
      { stdName: '6', divName: 'A' }
    ];

    const studentNamesBoys = [
      'Aarav Sharma', 'Vivaan Patel', 'Aditya Verma', 'Vihaan Singh', 'Arjun Kumar',
      'Sai Deshmukh', 'Reyansh Gupta', 'Muhammad Ali', 'Ishaan Joshi', 'Shaurya Kulkarni'
    ];

    const studentNamesGirls = [
      'Ananya Sen', 'Aadhya Patil', 'Diya Nair', 'Pari Mehta', 'Anvi Rao',
      'Myra Agarwal', 'Riya Shinde', 'Isha More', 'Aarohi Gawande', 'Kavya Pawar'
    ];

    for (const cls of sampleClasses) {
      const stdId = stdMap[cls.stdName];
      const divId = divMap[cls.divName];

      let rollCount = 1;
      // Seed 10 Boys
      for (const bName of studentNamesBoys) {
        const rollNum = `${rollCount.toString().padStart(2, '0')}`;
        const existing = await Student.findOne({ rollNumber: rollNum, standard: stdId, division: divId });
        if (!existing) {
          await Student.create({
            rollNumber: rollNum,
            name: bName,
            gender: 'male',
            standard: stdId,
            division: divId,
            status: 'active'
          });
        }
        rollCount++;
      }

      // Seed 10 Girls
      for (const gName of studentNamesGirls) {
        const rollNum = `${rollCount.toString().padStart(2, '0')}`;
        const existing = await Student.findOne({ rollNumber: rollNum, standard: stdId, division: divId });
        if (!existing) {
          await Student.create({
            rollNumber: rollNum,
            name: gName,
            gender: 'female',
            standard: stdId,
            division: divId,
            status: 'active'
          });
        }
        rollCount++;
      }
    }
    console.log('✅ Sample Students seeded for Std 5-A, 5-B, 6-A (20 students each: 10 Boys, 10 Girls)');

    // Seed Settings
    let existingSettings = await Settings.findOne();
    if (!existingSettings) {
      await Settings.create({
        schoolName: 'माध्यमिक व उच्च माध्यमिक विद्यामंदिर, राजापूर ता. येवला, जि. नाशिक',
        schoolLogo: '/school-logo.png',
        academicYear: '2026-2027'
      });
      console.log('✅ Default settings created');
    } else {
      existingSettings.schoolName = 'माध्यमिक व उच्च माध्यमिक विद्यामंदिर, राजापूर ता. येवला, जि. नाशिक';
      existingSettings.schoolLogo = '/school-logo.png';
      await existingSettings.save();
      console.log('✅ Updated settings with school name and logo');
    }

    console.log('\n🎉 Database seeding completed!');
    console.log('📧 Admin Login: admin@school.com / admin123');
    console.log('📧 Teacher Login: umesh@school.com / teacher123');

    process.exit(0);
  } catch (error) {
    console.error('❌ Seeding error:', error.message);
    process.exit(1);
  }
};

seedDatabase();
