/**
 * Returns true if the student is enrolled in 5 or more subjects/classes,
 * qualifying for the Rs. 800 per-class offer (instead of Rs. 1,000).
 * @param {object} student
 * @returns {boolean}
 */
function hasFiveClassDiscount(student) {
    return (student?.enrollments?.length || 0) >= 5;
}

/**
 * Computes the effective per-class fee for a student.
 * Standard Rs. 1,000 classes are discounted to Rs. 800 when the student
 * is enrolled in 5 or more classes.
 * @param {object} student
 * @param {number} baseFee
 * @returns {number}
 */
function getEffectiveSubjectFee(student, baseFee) {
    const fee = Number(baseFee) || 0;
    if (hasFiveClassDiscount(student) && fee === 1000) {
        return 800;
    }
    return fee;
}

module.exports = {
    hasFiveClassDiscount,
    getEffectiveSubjectFee
};
