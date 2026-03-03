import { Injectable } from '@nestjs/common';
import { Education, Experience, ProfileSkill } from '@prisma/client';

@Injectable()
export class SnapshotsService {
  createEducationSnapshotted(
    educations: (Education & { degreeLevel: { name: string } })[],
  ) {
    return educations.map((edu) => ({
      university: edu.university,
      fieldOfStudy: edu.fieldOfStudy,
      graduationYear: edu.graduationYear,
      degreeName: edu.degreeName,
      degreeLevel: edu.degreeLevel.name,
    }));
  }

  createExperienceSnapshotted(experiences: Experience[]) {
    return experiences.map((exp) => ({
      jobTitle: exp.jobTitle,
      companyName: exp.companyName,
      summary: exp.summary,
      descriptions: exp.descriptions,
      startDate: exp.startDate,
      endDate: exp.endDate,
    }));
  }

  createSkillsSnapshotted(
    skills: (ProfileSkill & { skill: { name: string } })[],
  ) {
    return skills.map((skill) => skill.skill.name);
  }
}
