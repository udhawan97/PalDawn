import type { BodyPartId, DiseaseSource } from './diseases'

interface ConditionGuide {
  organ: BodyPartId
  normal: string
  change: string
  inspect: string
  source: DiseaseSource
}

export const conditionGuides: Record<string, ConditionGuide> = {
  'ischaemic-heart-disease': {
    organ: 'heart',
    normal: 'The heart muscle needs its own blood supply. Coronary arteries usually widen during exercise to deliver more oxygen.',
    change: 'Plaque can narrow an artery. Even without a major blockage, small vessels may fail to widen enough. Either problem can leave working muscle short of oxygen, a state called ischaemia.',
    inspect: 'Find the two lower chambers, the ventricles. Think about the muscle around them. This view cannot show blood flow or plaque inside a vessel wall.',
    source: {
      id: 'nhlbi-coronary',
      title: 'Coronary heart disease causes and prevention',
      organization: 'NIH · NHLBI',
      url: 'https://www.nhlbi.nih.gov/health/coronary-heart-disease/causes',
    },
  },
  'covid-19': {
    organ: 'lungs',
    normal: 'The airways carry each breath to tiny air sacs. Oxygen passes from these sacs into nearby blood vessels.',
    change: 'SARS-CoV-2 can enter cells lining the airways by binding to a protein called ACE2. Many infections stay mild. Severe lung involvement can cause pneumonia and reduce oxygen transfer.',
    inspect: 'In the drawing, follow the outline of a lung from the top to its broad base. The model shows where the airways lead. It cannot show infected cells or how much oxygen reaches the blood.',
    source: {
      id: 'nhlbi-covid-lungs',
      title: 'COVID-19 and the lungs',
      organization: 'NIH · NHLBI',
      url: 'https://www.nhlbi.nih.gov/covid/lungs',
    },
  },
  stroke: {
    organ: 'brain',
    normal: 'Blood continuously delivers oxygen and nutrients to the brain. Different regions support movement, speech and vision.',
    change: 'A blocked artery deprives the tissue it supplies of oxygen. With a ruptured vessel, leaking blood can also compress nearby cells. The location of injury helps explain which abilities change.',
    inspect: 'Compare the frontal lobe near the forehead with the parietal lobe behind it. A stroke can affect a small region of either lobe. This view shows no clot or bleeding.',
    source: {
      id: 'nhlbi-stroke',
      title: 'What is a stroke?',
      organization: 'NIH · NHLBI',
      url: 'https://www.nhlbi.nih.gov/health/stroke',
    },
  },
  copd: {
    organ: 'lungs',
    normal: 'Air sacs stretch as you breathe in. Their elastic recoil helps push air back out.',
    change: 'Emphysema damages the walls between air sacs and weakens recoil. Chronic bronchitis inflames the airways and adds thick mucus. Both can make it hard to empty the lungs.',
    inspect: 'In the drawing, compare the upper and lower lobes. Each contains tiny airways and air sacs. A lobe’s outline cannot reveal lost elasticity or trapped air.',
    source: {
      id: 'nhlbi-copd',
      title: 'What is COPD?',
      organization: 'NIH · NHLBI',
      url: 'https://www.nhlbi.nih.gov/health/copd',
    },
  },
  'lower-respiratory-infection': {
    organ: 'lungs',
    normal: 'The bronchi carry air into each lung. Smaller branches end in air sacs called alveoli, where oxygen moves into the blood.',
    change: 'Acute bronchitis inflames the breathing tubes. Pneumonia affects lung tissue and can fill air sacs with fluid. Blood passing these sacs then picks up less oxygen.',
    inspect: 'Follow a branching airway on the lung drawing. In the air sac cutaway, compare the open space with one example of fluid accumulation in pneumonia. The colors and volume are illustrative.',
    source: {
      id: 'nhlbi-pneumonia',
      title: 'Pneumonia causes and risk factors',
      organization: 'NIH · NHLBI',
      url: 'https://www.nhlbi.nih.gov/health/pneumonia/causes',
    },
  },
  'lung-cancer': {
    organ: 'lungs',
    normal: 'The two main bronchi carry air from the windpipe into the lungs. Air travels through smaller tubes before reaching the air sacs.',
    change: 'Cancer can start in different cell types along this route. For example, an adenocarcinoma can begin in cells lining the air sacs. The type of cell and the extent of spread are separate questions.',
    inspect: 'In the drawing, locate a lung lobe and trace its edge towards the centre of the chest. This is a reference for location. It shows no tumour and cannot identify a cell type or cancer stage.',
    source: {
      id: 'nci-lung-cancer',
      title: 'Non-small cell lung cancer and its types',
      organization: 'NIH · National Cancer Institute',
      url: 'https://www.cancer.gov/types/lung/patient/non-small-cell-lung-treatment-pdq',
    },
  },
  dementia: {
    organ: 'brain',
    normal: 'Deep in each temporal lobe, the hippocampus helps form and retrieve memories of events, such as a conversation earlier today.',
    change: 'Alzheimer’s disease often affects the hippocampus and its connections early. Learning something new may become difficult. Other causes of dementia can affect different networks first.',
    inspect: 'Find the temporal lobe near the ear. The hippocampus lies deep inside it. The connections between individual nerve cells are too small to see here.',
    source: {
      id: 'alzheimers-society-brain',
      title: 'Understanding parts of the brain',
      organization: 'Alzheimer’s Society',
      url: 'https://www.alzheimers.org.uk/about-dementia/stages-and-symptoms/areas-of-the-brain',
    },
  },
  diabetes: {
    organ: 'pancreas',
    normal: 'As blood glucose rises after a meal, beta cells in the pancreas release insulin. This hormone helps muscle and fat cells take up glucose for energy or storage.',
    change: 'In type 1 diabetes, immune cells destroy the insulin-producing cells. In type 2, tissues respond less to insulin and the pancreas cannot make enough to compensate. Both raise blood glucose.',
    inspect: 'Trace the long outline of the pancreas from its wider head to its narrow tail. The tiny clusters of hormone-producing cells and their insulin release are invisible here.',
    source: {
      id: 'niddk-diabetes',
      title: 'What is diabetes?',
      organization: 'NIH · NIDDK',
      url: 'https://www.niddk.nih.gov/health-information/diabetes/overview/what-is-diabetes',
    },
  },
  'kidney-disease': {
    organ: 'kidneys',
    normal: 'Each filtering unit, or nephron, works in two stages. A cluster of tiny vessels filters fluid from blood. A tubule returns most water and useful substances to the blood.',
    change: 'In chronic kidney disease, damaged kidneys may clear less waste and excess water. Fluid can build up even when the kidneys still make urine.',
    inspect: 'Find the inward curve of a kidney where blood vessels enter or leave and urine drains away. Individual nephrons and the rate of filtration are beyond this view.',
    source: {
      id: 'niddk-ckd',
      title: 'What is chronic kidney disease in adults?',
      organization: 'NIH · NIDDK',
      url: 'https://www.niddk.nih.gov/health-information/kidney-disease/chronic-kidney-disease-ckd/what-is-chronic-kidney-disease',
    },
  },
  tuberculosis: {
    organ: 'lungs',
    normal: 'Immune cells called macrophages help protect the air sacs by engulfing inhaled microbes.',
    change: 'Immune cells can gather around tuberculosis bacteria, forming a cluster called a granuloma. A person with latent infection cannot spread TB. If the bacteria multiply, active disease may develop.',
    inspect: 'In the drawing, locate the outer edge of a lung lobe. Air sacs extend deep into this tissue. The model cannot show bacteria or distinguish latent infection from active TB.',
    source: {
      id: 'cdc-latent-tb',
      title: 'Clinical overview of latent tuberculosis infection',
      organization: 'CDC',
      url: 'https://www.cdc.gov/tb/hcp/clinical-overview/latent-tuberculosis-infection.html',
    },
  },
}
