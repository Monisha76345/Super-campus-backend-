import { EntityManager } from "typeorm";
import { PageWindow } from "src/core/common/types/pagination.types";
import { OutpassRequest } from "../entity/outpass.model";

export class OutpassRepository {
  constructor(private readonly manager: EntityManager) {}

  save(row: OutpassRequest): Promise<OutpassRequest> {
    return this.manager.getRepository(OutpassRequest).save(row);
  }

  findById(id: string): Promise<OutpassRequest | null> {
    return this.manager.getRepository(OutpassRequest).findOne({ where: { id } });
  }

  findPageByStudentId(studentId: string, window: PageWindow): Promise<[OutpassRequest[], number]> {
    return this.manager.getRepository(OutpassRequest).findAndCount({
      where: { studentId },
      order: { createdAt: "DESC" },
      skip: window.skip,
      take: window.take,
    });
  }

  findPage(window: PageWindow): Promise<[OutpassRequest[], number]> {
    return this.manager.getRepository(OutpassRequest).findAndCount({
      order: { createdAt: "DESC" },
      skip: window.skip,
      take: window.take,
    });
  }

  findByQrTokenOrId(token: string): Promise<OutpassRequest | null> {
    return this.manager.getRepository(OutpassRequest).findOne({
      where: [{ qrToken: token }, { id: token }],
    });
  }
}
