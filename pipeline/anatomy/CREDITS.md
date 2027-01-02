## Female reference additions in PalDawn

All of these data are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
The full view also uses male-derived BodyParts3D pieces, identified in the study panel.
The Female sources only view removes those pieces, including the fitted costal cartilage.
Sources describe geometry, not clinical validation of the assembled pose.

* **Two upper-arm bones** from Heath B. Henninger, University of Utah,
  [3D models of the human scapula and humerus with defined anatomic landmarks, v1.1](https://doi.org/10.5281/zenodo.18705106),
  2026. PalDawn used the paired complete female humeri, aligned each side to the arm pose and simplified both surfaces.
* **Four forearm bones** from the Medical University of Vienna,
  [QUADRA_HC, total-body PET/CT test and retest](https://doi.org/10.5281/zenodo.16588733),
  2025. PalDawn extracted and smoothed both radii and ulnae from the automated
  [MOOSE peripheral bone masks](https://github.com/ENHANCE-PET/MOOSE/blob/f590f56219ccd14bcf02ad44539cd555e93a88d1/MODEL_LABELS.md#clin_ct_peripheral_bones)
  for one female reference and adapted them to the pose.
* **79 bones and 28 estimated finger bone segments** from Seyed Hamidreza Alavi and Malte Asseln, [Visible Human 3D Models](https://doi.org/10.57967/hf/10464), 2026,
  [BoneHub CT, 02_Female](https://huggingface.co/datasets/BoneHub/visible-human-3d-models/tree/9cdfccfc74a42ea657c2adf055513e6371239f49/visible_human_3d_models/CT/Mesh/02_Female).
  PalDawn matched ribs to thoracic vertebrae, adjusted the shoulder girdle, jaw, hands and feet to the pose, and simplified surfaces.
  BoneHub supplies the phalanges of each digit as one surface. PalDawn used the
  [Visible Human Female CT reconstruction](https://doi.org/10.5281/zenodo.24544425),
  series 1004, to estimate joint boundaries, then separated, capped and posed
  each finger and thumb bone. The joint surfaces are approximations.
  [NCI Imaging Data Commons](https://doi.org/10.1148/rg.230180), [source collection](https://doi.org/10.5281/zenodo.12690049).
  **Courtesy of the U.S. National Library of Medicine.** These adaptations do not
  reflect the most current or accurate data available from NLM. NLM does not endorse PalDawn.
  PalDawn also repositioned 14 costal cartilages and the xiphoid and smoothed the fit of two great saphenous veins. These retain their BodyParts3D attribution.
* **74 lower-limb muscles** from Thor E. Andreassen, Donald R. Hume, Landon D. Hamilton, Karen E. Walker,
  Sean E. Higinbotham and Kevin B. Shelburne, [Visible Human Female](https://digitalcommons.du.edu/visiblehuman/1/), University of Denver, 2022.
  [Andreassen et al., Scientific Data 10, 34 (2023)](https://doi.org/10.1038/s41597-022-01905-2)
  also supplied the aligned CT used by BoneHub. Original imagery courtesy of the U.S. National Library of Medicine, Visible Human Project.
  [enruben/human-atlas](https://github.com/enruben/human-atlas/tree/4f8935a54aac1b9158cd6d9ba1da2d2f93301752)
  simplified the original geometry. PalDawn registered the muscles to the HRA pelvis, femora and lower legs and kept the HRA rectus femoris pair.
* **Nine study meshes** from [HRA United Female v1.10](https://lod.humanatlas.io/ref-organ/united-female/v1.10), Kristen Browne and Heidi Schlehlein,
  HuBMAP, 2026, via [slorksmo/Human-Atlas](https://github.com/slorksmo/Human-Atlas/blob/831234cef6e6e75977f3cc9dc810ecd370e6a5c9/public/ATTRIBUTION.md). PalDawn registered the sternum and oral surfaces, combined tongue regions and reduced triangle counts.
* **Fourteen muscle pieces** from the Medical University of Vienna
  [QUADRA_HC](https://doi.org/10.5281/zenodo.16588733), female test CT 024.
  PalDawn used [MuscleMap v1.4](https://github.com/MuscleMap/MuscleMap/tree/35a2138a4a3a63be713bae5584632ffc6433b960)
  via [MedMLX](https://github.com/MedMLX/musclemap-mlx/tree/v0.5.3) for automated
  segmentation, then registered ten muscle surfaces to female skeletal landmarks.
  The three [deltoid regions](https://pmc.ncbi.nlm.nih.gov/articles/PMC2666142/) per side are
  estimated from the clavicle, acromion and scapular spine. Muscle surfaces may end before tendons.
* **Six portal vein pieces** from Tingting Xie et al.,
  [Hepatic Vessel Map](https://doi.org/10.5281/zenodo.19885789), 2025,
  [dataset paper](https://doi.org/10.1038/s41597-026-07550-3).
  PalDawn divided one female portal vein mask (Center 1, case 001), smoothed
  the cuts and aligned selected branches to the HRA liver. Assignments to
  [right](https://pmc.ncbi.nlm.nih.gov/articles/PMC3036482/) segments V–VIII
  and [left](https://pmc.ncbi.nlm.nih.gov/articles/PMC6318453/) segment II
  are estimates by PalDawn. The VIII and VI pieces include the upstream
  anterior and posterior stems respectively. Two pieces represent VII.
* **Four organs, thirteen vessels and twelve neck muscles** from Wasserthal et al., [TotalSegmentator v2.0.1](https://doi.org/10.5281/zenodo.10047292),
  [female CT example s1380](https://docs.pyvista.org/api/examples/_autosummary/pyvista.examples.downloads.download_whole_body_ct_female.html)
  via [PyVista](https://github.com/pyvista/vtk-data/blob/5a3de12d34c24aa5dd5e5db1cbc2defebc0d4da3/Data/whole_body_ct/README.md).
  PalDawn also ran [TotalSegmentator](https://github.com/wasserth/TotalSegmentator)
  [head and neck models](https://doi.org/10.3390/cancers16020415) on s1380
  for the left internal jugular vein and neck muscles. PalDawn isolated connected
  masks, smoothed surfaces and adjusted them to the pose. Cuts along the
  [aorta](https://www.ncbi.nlm.nih.gov/books/NBK537319/) and
  [iliac vessels](https://www.ncbi.nlm.nih.gov/books/NBK519552/) are estimated.
  The site publishes no CT volumes, participant spreadsheets or model weights.

PalDawn reuses display identifiers and groupings to preserve study selections. These are educational
surface models from multiple sources. Registrations can leave gaps and intersections. They cannot
establish dimensions, anatomical variation or differences between sexes. Qualified review is pending.
