import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell, WidthType, VerticalAlign } from 'docx';
import { saveAs } from 'file-saver';

export async function exportTNAReport(vision: string, directions: any[]) {
  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          new Paragraph({
            text: "訓練需求分析 (TNA) 策略報告",
            heading: HeadingLevel.HEADING_1,
            alignment: AlignmentType.CENTER,
            spacing: { after: 400 },
          }),
          new Paragraph({
            children: [
              new TextRun({ text: "組織願景與策略目標：", bold: true }),
            ],
            spacing: { before: 200, after: 100 },
          }),
          new Paragraph({
            text: vision,
            spacing: { after: 400 },
          }),
          new Paragraph({
            text: "建議訓練主軸 (Strategic Pillars)",
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 400, after: 200 },
          }),
          ...directions.flatMap((dir, index) => [
            new Paragraph({
              children: [
                new TextRun({ text: `${index + 1}. ${dir.title}`, bold: true, size: 28 }),
              ],
              spacing: { before: 200, after: 100 },
            }),
            new Paragraph({
              children: [
                new TextRun({ text: "策略對齊：", bold: true, color: "2563EB" }),
                new TextRun({ text: dir.strategicAlignment || "組織核心發展" }),
              ],
            }),
            new Paragraph({
              text: dir.description,
              spacing: { after: 100 },
            }),
            new Paragraph({
              children: [
                new TextRun({ text: "推薦建議課程：", bold: true }),
                new TextRun({ text: (dir.recommendedCourseTitles || []).join("、") }),
              ],
              spacing: { after: 300 },
            }),
          ]),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `TNA_策略報告_${new Date().toLocaleDateString()}.docx`);
}

export async function exportCourseDesignDoc(design: any) {
  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          new Paragraph({
            text: `課程設計企劃書：${design.title}`,
            heading: HeadingLevel.HEADING_1,
            alignment: AlignmentType.CENTER,
            spacing: { after: 400 },
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              createRow("建議授課部門", design.targetDepartment || "全體員工"),
              createRow("預計授課對象", (design.targetParticipants || []).map((p: any) => `${p.dept || ''} ${p.title || ''} ${p.name}`).join("\n") || "不限人員"),
              createRow("建議時數", design.duration || "視需求調整"),
              createRow("建議授課講師", design.recommendedInstructor || "智慧媒合中"),
              createRow("課程目標", design.goals),
              createRow("課程大綱", design.outline),
              createRow("訓練方法", design.methods),
              createRow("評估方式", design.evaluation),
              createRow("預期訓練成果", design.expectedResults),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const safeTitle = design.title.replace(/[\\/:*?"<>|]/g, "_");
  saveAs(blob, `課程企劃書_${safeTitle}.docx`);
}

export async function exportCourseApprovalDoc(course: any) {
  try {
    const design = course.tnaDesign || {};
    const doc = new Document({
      sections: [
        {
          properties: {},
          children: [
            new Paragraph({
              text: "培訓課程開課簽核單",
              heading: HeadingLevel.HEADING_1,
              alignment: AlignmentType.CENTER,
              spacing: { after: 400 },
            }),
            
            new Paragraph({
              children: [new TextRun({ text: "一、 課程基本資訊", bold: true, size: 24 })],
              spacing: { before: 200, after: 200 },
            }),
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                createRow("課程名稱", course.title),
                createRow("開課部門", course.department || "全公司"),
                createRow("課程說明", design.courseDescriptionType || "無"),
                createRow("預計訓練類型", design.trainingType || "無"),
                createRow("上課方式", design.deliveryType || "無"),
                createRow("課程類別", design.courseCategory || "無"),
                createRow("擬定版本", `v${course.currentVersion || 1}`),
                createRow("預計授課對象", (design.targetParticipants || []).map((p: any) => `${p.dept || ''} ${p.title || ''} ${p.name}`).join("\n") || "不限人員"),
                createRow("預計開課日", course.startDate || "待定"),
                createRow("建議時數", design.duration || "視需求調整"),
                createRow("講師/機構", design.recommendedInstructor || course.instructor || "待定"),
                createRow("預計上課地點", design.locationType === '其他' ? design.locationCustom : (design.locationType || "無")),
                createRow("預計訓練費用", design.trainingCost ? `${design.trainingCost} ${design.trainingCostUnit === '其他' ? design.trainingCostUnitCustom : design.trainingCostUnit}` : "無"),
              ],
            }),

            new Paragraph({
              children: [new TextRun({ text: "二、 課程設計內容", bold: true, size: 24 })],
              spacing: { before: 400, after: 200 },
            }),
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                createRow("課程目標", design.goals),
                createRow("課程大綱", design.outline),
                createRow("訓練方法", design.methods),
                createRow("評估方式", design.evaluation),
                createRow("預期訓練成果", design.expectedResults),
              ],
            }),

            new Paragraph({
              children: [new TextRun({ text: "三、 單位簽核", bold: true, size: 24 })],
              spacing: { before: 400, after: 200 },
            }),
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  children: [
                    new TableCell({ 
                      width: { size: 20, type: WidthType.PERCENTAGE },
                      children: [new Paragraph({ children: [new TextRun({ text: "申請主管", bold: true })], alignment: AlignmentType.CENTER })],
                      shading: { fill: "F3F4F6" },
                      verticalAlign: VerticalAlign.CENTER,
                    }),
                    new TableCell({ 
                      width: { size: 80, type: WidthType.PERCENTAGE },
                      children: [new Paragraph({ children: [new TextRun({ text: "\n\n簽章：                日期：" })], alignment: AlignmentType.LEFT })],
                    }),
                  ]
                }),
                new TableRow({
                  children: [
                    new TableCell({ 
                      width: { size: 20, type: WidthType.PERCENTAGE },
                      children: [new Paragraph({ children: [new TextRun({ text: "人資單位", bold: true })], alignment: AlignmentType.CENTER })],
                      shading: { fill: "F3F4F6" },
                      verticalAlign: VerticalAlign.CENTER,
                    }),
                    new TableCell({ 
                      width: { size: 80, type: WidthType.PERCENTAGE },
                      children: [new Paragraph({ children: [new TextRun({ text: "\n\n簽章：                日期：" })], alignment: AlignmentType.LEFT })],
                    }),
                  ]
                }),
                new TableRow({
                  children: [
                    new TableCell({ 
                      children: [new Paragraph({ children: [new TextRun({ text: "管理部", bold: true })], alignment: AlignmentType.CENTER })],
                      shading: { fill: "F3F4F6" },
                      verticalAlign: VerticalAlign.CENTER,
                    }),
                    new TableCell({ 
                      children: [
                        new Paragraph({ children: [new TextRun({ text: "□ 通過  □ 未通過" })], spacing: { before: 100, after: 100 } }),
                        new Paragraph({ children: [new TextRun({ text: "說明：", color: "666666" })], spacing: { after: 400 } }),
                        new Paragraph({ children: [new TextRun({ text: "簽章：                日期：" })], alignment: AlignmentType.LEFT }),
                      ],
                    }),
                  ]
                }),
                new TableRow({
                  children: [
                    new TableCell({ 
                      children: [new Paragraph({ children: [new TextRun({ text: "總經理", bold: true })], alignment: AlignmentType.CENTER })],
                      shading: { fill: "F3F4F6" },
                      verticalAlign: VerticalAlign.CENTER,
                    }),
                    new TableCell({ 
                      children: [
                        new Paragraph({ children: [new TextRun({ text: "□ 通過  □ 未通過" })], spacing: { before: 100, after: 100 } }),
                        new Paragraph({ children: [new TextRun({ text: "內容：", color: "666666" })], spacing: { after: 400 } }),
                        new Paragraph({ children: [new TextRun({ text: "簽章：                日期：" })], alignment: AlignmentType.LEFT }),
                      ],
                    }),
                  ]
                }),
              ]
            }),
            
            new Paragraph({
              text: `列印日期: ${new Date().toLocaleDateString()}`,
              alignment: AlignmentType.RIGHT,
              spacing: { before: 400 },
            }),
          ],
        },
      ],
    });

    const blob = await Packer.toBlob(doc);
    const safeTitle = (course.title || "課程簽核單").replace(/[\\/:*?"<>|]/g, "_");
    const fileName = `課程簽核單_${safeTitle}.docx`;

    try {
      saveAs(blob, fileName);
    } catch (saveError) {
      console.warn("saveAs failed, attempting manual download fallback", saveError);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    }
  } catch (err) {
    console.error("docx generation error:", err);
    throw err;
  }
}

export async function exportConsolidatedDepartmentalPlan(groupedDesigns: Record<string, any[]>) {
  const sections = Object.entries(groupedDesigns).map(([dept, designs]) => ({
    properties: {},
    children: [
      new Paragraph({
        text: `${dept} - 建議年度訓練計畫`,
        heading: HeadingLevel.HEADING_1,
        alignment: AlignmentType.CENTER,
        spacing: { before: 400, after: 400 },
      }),
      ...designs.flatMap((design) => [
        new Paragraph({
          text: design.title,
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 200 },
          pageBreakBefore: true,
        }),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            createRow("建議授課部門", design.targetDepartment || dept),
            createRow("預計授課對象", (design.targetParticipants || []).map((p: any) => `${p.dept || ''} ${p.title || ''} ${p.name}`).join("\n") || "不限人員"),
            createRow("建議時數", design.duration || "視需求調整"),
            createRow("建議授課講師", design.recommendedInstructor || "智慧媒合中"),
            createRow("課程目標", design.goals),
            createRow("課程大綱", design.outline),
            createRow("訓練方法", design.methods),
            createRow("評估方式", design.evaluation),
            createRow("預期訓練成果", design.expectedResults),
            createRow("備課移轉狀態", design.transferStatus || "尚未檢查"),
          ],
        }),
        new Paragraph({ text: "", spacing: { after: 400 } }),
      ]),
    ],
  }));

  const doc = new Document({ sections });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `部門年度訓練計畫彙整_${new Date().getFullYear()}.docx`);
}

export async function exportAnnualTrainingOverview(courses: any[]) {
  // Sort courses by department
  const sortedCourses = [...courses].sort((a, b) => 
    (a.department || "").localeCompare(b.department || "")
  );

  const tableRows = [
    new TableRow({
      children: [
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "課程名稱", bold: true })], alignment: AlignmentType.CENTER })], shading: { fill: "F3F4F6" } }),
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "課程大綱", bold: true })], alignment: AlignmentType.CENTER })], shading: { fill: "F3F4F6" } }),
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "開課部門", bold: true })], alignment: AlignmentType.CENTER })], shading: { fill: "F3F4F6" } }),
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "預計開課日", bold: true })], alignment: AlignmentType.CENTER })], shading: { fill: "F3F4F6" } }),
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "時數", bold: true })], alignment: AlignmentType.CENTER })], shading: { fill: "F3F4F6" } }),
      ]
    }),
    ...sortedCourses.map(course => {
      const design = course.tnaDesign || {};
      return new TableRow({
        children: [
          new TableCell({ children: [new Paragraph({ text: course.title || "無" })] }),
          new TableCell({ children: [new Paragraph({ text: design.outline || "無" })] }),
          new TableCell({ children: [new Paragraph({ text: course.department || "全公司", alignment: AlignmentType.CENTER })] }),
          new TableCell({ children: [new Paragraph({ text: course.startDate || "待定", alignment: AlignmentType.CENTER })] }),
          new TableCell({ children: [new Paragraph({ text: design.duration || "無", alignment: AlignmentType.CENTER })] }),
        ]
      });
    })
  ];

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              orientation: "landscape" as any,
            }
          }
        },
        children: [
          new Paragraph({
            text: `${new Date().getFullYear()} 年度訓練課程總覽表`,
            heading: HeadingLevel.HEADING_1,
            alignment: AlignmentType.CENTER,
            spacing: { after: 400 },
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: tableRows,
          }),
          new Paragraph({
            text: `列印日期: ${new Date().toLocaleDateString()}`,
            alignment: AlignmentType.RIGHT,
            spacing: { before: 400 },
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const fileName = `年度訓練課程總覽表_${new Date().getFullYear()}.docx`;
  
  try {
    saveAs(blob, fileName);
  } catch (err) {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  }
}

function createRow(label: string, value: any) {
  const textValue = String(value || "無");
  // Split by newline and create multiple paragraphs in the cell if needed
  const paragraphs = textValue.split('\n').map(line => 
    new Paragraph({ 
      children: [new TextRun({ text: line.trim() })],
      spacing: { after: 100 }
    })
  );

  return new TableRow({
    children: [
      new TableCell({
        width: { size: 25, type: WidthType.PERCENTAGE },
        children: [new Paragraph({ children: [new TextRun({ text: label, bold: true })] })],
        shading: { fill: "F3F4F6" },
        verticalAlign: VerticalAlign.CENTER,
      }),
      new TableCell({
        width: { size: 75, type: WidthType.PERCENTAGE },
        children: paragraphs.length > 0 ? paragraphs : [new Paragraph({ text: "無" })],
      }),
    ],
  });
}
