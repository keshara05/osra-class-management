const Subject = require('../models/Subject');
const User = require('../models/User');
const Student = require('../models/Student');

exports.getAllSubjects = async (req, res) => {
    try {
        const subjects = await Subject.find();
        res.json(subjects);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.createSubject = async (req, res) => {
    try {
        const { name, description, color, fee, feeType, classDaysCount, gradeSchedules, teacherName, teacherDescription, teacherImage } = req.body;
        if (!name) return res.status(400).json({ message: 'Name is required' });

        const existing = await Subject.findOne({ name });
        if (existing) return res.status(400).json({ message: 'Subject already exists' });

        const subject = new Subject({ 
            name, 
            description, 
            color, 
            fee: fee || 0, 
            feeType: feeType || 'monthly',
            classDaysCount: classDaysCount || 5,
            gradeSchedules: gradeSchedules || []
        });
        await subject.save();

        // Create or update teacher if teacherName is provided
        if (teacherName) {
            const userExists = await User.findOne({ username: teacherName });
            if (!userExists) {
                await User.create({
                    username: teacherName,
                    password: 'password', // Default password
                    role: 'teacher',
                    assignedSubject: subject.name,
                    description: teacherDescription || '',
                    image: teacherImage || ''
                });
            } else {
                userExists.assignedSubject = subject.name;
                if (teacherDescription !== undefined) userExists.description = teacherDescription;
                if (teacherImage !== undefined) userExists.image = teacherImage;
                await userExists.save();
            }
        }

        res.status(201).json(subject);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.updateSubject = async (req, res) => {
    try {
        const { subjectName } = req.params;
        const { id, originalName, name, description, color, fee, feeType, classDaysCount, gradeSchedules, teacherName, teacherDescription, teacherImage } = req.body;

        const targetName = originalName || subjectName;
        let existingSubject = null;

        if (id) {
            existingSubject = await Subject.findById(id);
        }
        if (!existingSubject && targetName) {
            existingSubject = await Subject.findOne({ name: targetName });
            if (!existingSubject) {
                const escaped = targetName.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                existingSubject = await Subject.findOne({ name: { $regex: new RegExp(`^\\s*${escaped}\\s*$`, 'i') } });
            }
        }

        if (!existingSubject) {
            return res.status(404).json({ message: 'Subject not found' });
        }

        const previousName = existingSubject.name;
        const updateData = {};
        if (name !== undefined && String(name).trim() !== '') updateData.name = String(name).trim();
        if (description !== undefined) updateData.description = description;
        if (color !== undefined) updateData.color = color;
        if (fee !== undefined && fee !== null && fee !== '') {
            const parsedFee = Number(fee);
            if (!Number.isNaN(parsedFee)) updateData.fee = parsedFee;
        }
        if (feeType !== undefined) updateData.feeType = feeType;
        if (classDaysCount !== undefined && classDaysCount !== null && classDaysCount !== '') {
            const parsedDays = parseInt(classDaysCount, 10);
            if (!Number.isNaN(parsedDays)) updateData.classDaysCount = parsedDays;
        }
        if (gradeSchedules !== undefined) updateData.gradeSchedules = gradeSchedules;

        const subject = await Subject.findByIdAndUpdate(existingSubject._id, updateData, { new: true });

        // Cascade rename assignedSubject for teachers and student enrollments
        if (updateData.name && updateData.name !== previousName) {
            await User.updateMany(
                { role: 'teacher', assignedSubject: previousName },
                { assignedSubject: updateData.name }
            );

            await Student.updateMany(
                { "enrollments.subject": previousName },
                { "$set": { "enrollments.$[elem].subject": updateData.name } },
                { arrayFilters: [{ "elem.subject": previousName }] }
            );
        }

        // Update teacher if teacherName is provided or cleared
        if (teacherName !== undefined) {
            // Unassign previous teachers who had this subject
            await User.updateMany(
                { role: 'teacher', assignedSubject: { $in: [previousName, subject.name] }, username: { $ne: teacherName } },
                { $unset: { assignedSubject: "" } }
            );

            if (teacherName) {
                const userExists = await User.findOne({ username: teacherName });
                if (!userExists) {
                    await User.create({
                        username: teacherName,
                        password: 'password', // Default password
                        role: 'teacher',
                        assignedSubject: subject.name,
                        description: teacherDescription || '',
                        image: teacherImage || ''
                    });
                } else {
                    userExists.assignedSubject = subject.name;
                    if (teacherDescription !== undefined) userExists.description = teacherDescription;
                    if (teacherImage !== undefined) userExists.image = teacherImage;
                    await userExists.save();
                }
            }
        }

        res.json(subject);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.deleteSubject = async (req, res) => {
    try {
        const { subjectName } = req.params;
        const subject = await Subject.findOneAndDelete({ name: subjectName });

        if (!subject) {
            return res.status(404).json({ message: 'Subject not found' });
        }

        // Unlink teachers
        await User.updateMany(
            { role: 'teacher', assignedSubject: subjectName },
            { $unset: { assignedSubject: "" } }
        );

        // Remove enrollments from students
        await Student.updateMany(
            {},
            { $pull: { enrollments: { subject: subjectName } } }
        );

        res.json({ message: 'Subject deleted successfully', subjectName });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};
