USE PatientAcquisition;
GO
SET NOCOUNT ON;

IF NOT EXISTS (SELECT 1 FROM dbo.Content)
BEGIN
    DECLARE @today DATE=CONVERT(date,SYSUTCDATETIME());
    DECLARE @disclaimer NVARCHAR(120)=N'Demo content for a software prototype. This is not medical advice.';
    DECLARE @rules TABLE([rule] NVARCHAR(200) PRIMARY KEY);
    INSERT @rules VALUES
    (N'No guaranteed results'),(N'No patient data in ads'),(N'Consent before contact'),(N'No pay-per-referral'),
    (N'No misleading testimonials'),(N'Doctor-reviewed'),(N'Disclaimer present'),(N'No cold messaging without permission');

    DECLARE @content TABLE (
        title NVARCHAR(200), type NVARCHAR(20), author_doctor NVARCHAR(160), slug NVARCHAR(200),
        summary NVARCHAR(500), body NVARCHAR(MAX), category NVARCHAR(80), tags NVARCHAR(500),
        reading_minutes SMALLINT, reviewed_by NVARCHAR(160), last_reviewed DATE,
        disclaimer_included BIT, status NVARCHAR(20), cost_spent DECIMAL(12,2)
    );

    INSERT @content(title,type,author_doctor,slug,summary,body,category,tags,reading_minutes,reviewed_by,last_reviewed,disclaimer_included,status,cost_spent) VALUES
    (N'Seasonal flu: prevention and when to see a doctor',N'Article',N'Dr. A. Demo',N'seasonal-flu-prevention',
     N'General information about everyday steps that may reduce the spread of seasonal respiratory illness and when to seek professional guidance.',
     N'# Seasonal flu: prevention and when to see a doctor

Seasonal influenza is a respiratory illness that tends to circulate more during some parts of the year. Many different viruses can cause similar symptoms, so reading an article cannot establish what is making someone feel unwell. This overview shares everyday prevention ideas and general signs that it may be useful to contact a health professional.

## Everyday prevention

Regular handwashing with soap and water, especially before eating and after coughing or sneezing, is a practical habit. If washing is not available, a suitable hand sanitizer can be an alternative. Cover coughs and sneezes, dispose of tissues, and clean commonly touched surfaces. Improving indoor airflow when practical and avoiding close contact with people who are unwell can also help limit exposure. Public health guidance about seasonal vaccination may change; discuss personal questions with a qualified local health professional.

## If someone feels unwell

Rest, fluids, and making it easier to stay home and avoid close contact may support comfort and reduce spread. Keep shared household items clean and consider the needs of people at greater risk of serious illness. A clinician or local health service can help decide what level of care is appropriate, particularly when symptoms are severe, worsening, unusual, or causing concern. Seek urgent help for difficulty breathing, bluish lips or face, new confusion, inability to stay awake, or another emergency warning sign.

## When to ask for guidance

Consider contacting a health professional if symptoms are not improving, a person has a long-term health condition, or there is uncertainty about caring for an infant or another higher-risk person. Local services can explain available options and current recommendations. This general guide cannot replace an individual assessment or account for local conditions.

'+@disclaimer,N'General Health',N'flu,prevention,respiratory health',3,N'Dr. A. Demo',DATEADD(day,-4,@today),1,N'Published',120.00),
    (N'Everyday habits for managing type 2 diabetes',N'Article',N'Dr. B. Demo',N'type-2-diabetes-everyday-habits',
     N'Practical, general education on routines, food, movement, sleep, and communication for people learning about type 2 diabetes.',
     N'# Everyday habits for managing type 2 diabetes

Type 2 diabetes is a long-term health condition involving how the body manages glucose. Each person''s circumstances are different, and an article cannot recommend an individual care plan. The ideas below are general topics to discuss with a qualified health professional, not a substitute for their guidance.

## Build routines that fit real life

Regular meal and sleep routines can make a day feel more predictable. Some people find it useful to plan meals ahead, keep a simple record of habits they want to discuss, or identify small changes that fit their schedule and culture. There is no single eating pattern that suits everyone. A registered nutrition professional or clinician can help adapt general food guidance to personal preferences, health needs, and access to food.

## Make room for movement and rest

Movement can include walking, household tasks, stretching, or another activity that feels manageable. Start from what is comfortable and ask a health professional before making a major change when there are questions about safety. Sleep and stress also affect everyday wellbeing, so noting patterns may help guide a useful conversation. Avoid treating any single habit as a guarantee of a particular health result.

## Keep communication open

Appointments are a chance to ask what monitoring means, how to understand personal targets, and which symptoms deserve timely attention. Follow the individual plan provided by the care team; do not start, stop, or change medicines based on general online material. Bring questions and a list of concerns if that makes conversations easier. A trusted supporter can join when the person wants help remembering information.

## A supportive approach

Progress is not always straightforward, and setbacks do not define a person. Focus on realistic routines, accessible support, and questions for the care team. If information online conflicts with personal advice, check with the professional who knows the person''s situation. General education is a starting point for informed discussion, not diagnosis or treatment.

'+@disclaimer,N'Diabetes',N'diabetes,habits,wellbeing',3,N'Dr. B. Demo',DATEADD(day,-8,@today),1,N'Published',135.00),
    (N'Understanding blood pressure numbers',N'Article',N'Dr. A. Demo',N'understanding-blood-pressure-numbers',
     N'A plain-language introduction to systolic and diastolic readings, factors that affect measurements, and questions to ask a professional.',
     N'# Understanding blood pressure numbers

A blood pressure reading contains two numbers, commonly written with a slash. The upper number, systolic pressure, describes pressure in the arteries when the heart beats. The lower number, diastolic pressure, describes pressure between beats. A single reading is only a snapshot, and interpretation depends on the person and the circumstances.

## Why readings can vary

Activity, worry, caffeine, talking, a full bladder, and the fit or position of a cuff may affect a measurement. Readings can differ at different times of day and between visits. When a measurement is taken, sitting quietly with feet supported and an arm resting near heart level can help make the process more consistent. Follow the instructions from the clinician or device maker, since equipment and recommendations can differ.

## Putting a number in context

One result does not by itself explain a person''s overall health. Health professionals consider repeated measurements, medical history, other factors, and the method used to measure. A clinician can explain what a particular reading means for an individual and whether follow-up is appropriate. Do not compare readings with another person or make care decisions from a general chart alone.

## Helpful questions

Ask how and when measurements should be taken, how results should be recorded, and what changes warrant a call. If using a home monitor, bring it to an appointment when possible so the technique and device can be reviewed. Keep a record only if the care team recommends one, and use the method they suggest. For a very concerning result or symptoms such as chest pain, severe shortness of breath, fainting, or new weakness, seek urgent help rather than relying on an online explanation.

'+@disclaimer,N'Heart Health',N'blood pressure,heart health,measurements',3,N'Dr. A. Demo',DATEADD(day,-12,@today),1,N'Published',95.00),
    (N'Sleep hygiene basics',N'Article',N'Dr. B. Demo',N'sleep-hygiene-basics',
     N'An accessible overview of sleep-friendly routines, bedroom habits, and when persistent sleep concerns are worth discussing.',
     N'# Sleep hygiene basics

Sleep supports attention, mood, and everyday functioning, but needs and schedules differ across ages and life circumstances. Sleep hygiene means habits and surroundings that may make rest easier; it is not a promise that sleep will improve or a treatment for a sleep disorder. Consider these ideas as options to discuss and adapt, not a checklist everyone must follow.

## Create a repeatable wind-down

Some people find a consistent time for getting ready for bed helpful, even when the exact bedtime changes. A quiet activity such as reading, gentle stretching, or listening to calm audio can mark a transition from the day. Dimming lights and putting away work may help make the bedroom feel more restful. If worries or unfinished tasks keep returning, writing down a short reminder for tomorrow may help set them aside temporarily.

## Make the environment comfortable

A dark, quiet, and comfortably cool room works for many people, though household realities vary. Reduce interruptions where practical and reserve the bed for rest when possible. If a partner, child, shift schedule, shared room, or noisy environment affects sleep, a perfect routine may not be realistic; small adjustments are still worthwhile.

## Keep a steady rhythm where possible

Morning daylight and regular daytime activity can support a predictable daily rhythm. Late caffeine, nicotine, alcohol, large meals, or bright screens affect people differently. Notice whether any pattern seems relevant rather than assuming one rule applies to everyone. Avoid using alcohol or unprescribed products as sleep solutions.

## When to seek support

Talk with a health professional when sleep difficulties persist, interfere with daily life, or occur with loud snoring, pauses in breathing, or other worrying symptoms. They can consider the person''s context and discuss appropriate next steps. This guide is general information, not an assessment of an individual sleep problem.

'+@disclaimer,N'Sleep',N'sleep,routines,wellbeing',3,N'Dr. B. Demo',DATEADD(day,-16,@today),1,N'Published',80.00),
    (N'Childhood fever: when to call a doctor',N'Article',N'Dr. A. Demo',N'childhood-fever-when-to-call',
     N'General guidance for caregivers on observing a child with a fever and recognizing situations that deserve professional attention.',
     N'# Childhood fever: when to call a doctor

A fever is a body temperature above its usual range and can happen for many reasons. This article cannot determine the cause or assess a particular child. Age, overall behavior, health history, and other symptoms all matter, so caregivers should contact a qualified health professional when they are unsure.

## Observe the whole child

Notice whether the child is responsive, able to drink, urinating as usual, and showing interest in familiar activities. Record the temperature and how it was measured if a clinician asks. A number alone does not describe how a child is doing. Keep the child comfortable and offer fluids that are appropriate for their age, following guidance from the child''s care team. Avoid relying on online dosing charts or giving medicines based on another child''s experience.

## When to call

Contact a clinician promptly when a very young infant has a fever, a child seems unusually sleepy or difficult to wake, is breathing with difficulty, cannot keep fluids down, shows signs of dehydration, develops a concerning rash, or symptoms are getting worse. Seek emergency help for severe breathing problems, a seizure, blue or gray coloring, unresponsiveness, or another immediate danger. These examples are not a complete list; a caregiver''s concern is a valid reason to ask for advice.

## Prepare for a conversation

It may help to note when symptoms began, the highest temperature and method used, recent changes in eating or drinking, and any relevant health conditions. Ask what signs mean the child needs urgent care and how to reach help after hours. Follow instructions from the clinician who knows the child, because age and personal circumstances change what is appropriate.

## Remember

Online information cannot replace a timely assessment. If there is uncertainty about a child''s safety, contact local medical services rather than waiting for an article to provide an answer.

'+@disclaimer,N'Child Health',N'children,fever,caregivers',3,N'Dr. A. Demo',DATEADD(day,-20,@today),1,N'Published',105.00),
    (N'Coping with everyday stress',N'Article',N'Dr. B. Demo',N'coping-with-everyday-stress',
     N'Everyday ideas for noticing stress, finding brief moments of recovery, and reaching out for support when needed.',
     N'# Coping with everyday stress

Stress is a common response to demands, uncertainty, and change. It can affect people differently and may come and go with circumstances. Everyday coping ideas are not a substitute for mental health care, and they will not solve every source of stress. The aim is to identify manageable supports and recognize when more help may be useful.

## Notice patterns without judgment

Pause to name what feels demanding and what is within reach today. Some people find it useful to write down stressors, body sensations, or moments that bring relief. This is not a test of coping ability; it is a way to notice patterns. Consider whether sleep, workload, caregiving, finances, or social connection is affecting how the day feels.

## Try small reset moments

A few slow breaths, a short walk, a stretch, or a quiet moment away from a screen may offer a pause. Choose something that feels comfortable and accessible. Breaking a large task into a first small step can make it easier to begin. If possible, schedule restorative activities and protect time for supportive relationships. Different approaches work for different people, so there is no need to force a technique that feels unhelpful.

## Connect with support

Talking with someone trustworthy can reduce isolation. A health professional or counselor can help when stress feels persistent, affects daily activities, or is difficult to manage alone. Ask about available options and any cost or access considerations. Seeking help is a practical choice, not a sign of failure.

## When to seek urgent help

If someone may harm themselves or another person, feels unable to stay safe, or faces an immediate crisis, contact local emergency services or a crisis support service now. Stay with a trusted person if that is safe and possible. This general article cannot assess an emergency or replace professional support.

'+@disclaimer,N'Mental Wellness',N'stress,coping,support',3,N'Dr. B. Demo',DATEADD(day,-24,@today),1,N'Published',88.00),
    (N'Sun protection and skin checks',N'Article',N'Dr. A. Demo',N'sun-protection-and-skin-checks',
     N'Everyday sun-safety reminders and a general explanation of noticing skin changes and bringing concerns to a professional.',
     N'# Sun protection and skin checks

Sunlight is part of daily life, and ultraviolet exposure can affect skin over time. Protective habits are useful outdoors in many seasons and settings, including near water or reflective surfaces. No approach eliminates all risk, and these general reminders do not identify or diagnose skin conditions.

## Everyday protection

Use shade when it is available, especially during the strongest sun hours. Clothing that covers skin, a broad-brimmed hat, and sunglasses can add barriers. Apply a broad-spectrum sunscreen according to its label and reapply as directed, particularly after swimming or sweating. Sunscreen is one part of protection, not a reason to stay out longer. Ask a qualified health professional about products or precautions that fit personal needs, including for infants and people with skin sensitivities.

## Paying attention to skin

People can become familiar with the usual appearance of their skin without trying to diagnose every mark. Notice a new or changing spot, a sore that does not seem to heal, or a change that concerns you. Skin tones and conditions vary, and not every change is serious; a professional can assess what it means. Use good lighting and a mirror if checking is comfortable, and ask someone trusted for help with areas that are hard to see.

## Bring questions to an appointment

If a spot changes, bleeds, itches persistently, or simply causes concern, arrange advice from a qualified clinician. Note when it appeared and what changed, but avoid relying on photos or online comparisons for a conclusion. A professional can determine whether further assessment is appropriate.

## Keep it practical

Choose protective steps that fit the activity, weather, and access to supplies. Small consistent habits can be easier to maintain than complicated routines. This information is educational only and cannot replace an individual skin assessment.

'+@disclaimer,N'Skin Care',N'sun safety,skin,prevention',3,N'Dr. A. Demo',DATEADD(day,-28,@today),1,N'Published',110.00),
    (N'Heart-healthy eating on a budget',N'Article',N'Dr. B. Demo',N'heart-healthy-eating-on-a-budget',
     N'Flexible food-planning ideas that connect general heart-health education with affordability, access, and personal preferences.',
     N'# Heart-healthy eating on a budget

Food choices are shaped by budget, culture, cooking facilities, time, and personal health needs. There is no single menu that is right for everyone. General heart-health education often emphasizes a varied pattern of foods, but a clinician or registered nutrition professional can help adapt suggestions to a person''s circumstances.

## Plan around what is available

Before shopping, check what is already in the cupboard and choose a few meals that can share ingredients. Frozen and canned vegetables or fruit can be convenient options; compare labels and choose versions that fit personal preferences. Dry beans, lentils, oats, and other shelf-stable staples may work in many dishes and can be portioned across meals. Local prices and product choices vary, so these are possibilities rather than rules.

## Make flexible meals

Combine vegetables, grains or other staple foods, and a source of protein in ways that suit familiar recipes. Leftovers can become another meal, and batch cooking may save time when storage and kitchen access allow. Flavor can come from herbs, spices, citrus, or other ingredients people enjoy. If a person has dietary restrictions or a care plan, follow that guidance rather than a generic recipe.

## Compare the full cost

Unit prices, seasonal produce, store brands, and community food programs may help with planning. Transportation, storage, and preparation time also affect what is realistic. A food bank, community program, or local social worker may be able to share options when food access is difficult. Asking for support is appropriate.

## Keep goals personal

Online meal plans should not replace advice for a specific health condition. Ask a professional which changes matter most for individual needs and what affordable substitutions may work. A sustainable approach respects enjoyment, culture, and access instead of aiming for perfection.

'+@disclaimer,N'Heart Health',N'food,budget,heart health',3,N'Dr. B. Demo',DATEADD(day,-32,@today),1,N'Published',125.00),
    (N'What to expect at your first telehealth visit',N'Article',N'Dr. A. Demo',N'first-telehealth-visit',
     N'A step-by-step overview of preparing for a virtual health appointment, privacy considerations, and what to do if the connection fails.',
     N'# What to expect at your first telehealth visit

Telehealth is a way to speak with a health professional using a phone, video, or another approved communication method. Whether it is appropriate depends on the reason for the visit and the person''s circumstances. The care team can explain available options, privacy practices, and any limits before an appointment is arranged.

## Before the visit

Check the appointment time and the connection method provided by the care team. If video is planned, test the device, camera, microphone, and internet connection when possible. Choose a quiet, private place, but tell the care team if privacy is limited so alternatives can be discussed. Keep a list of questions, relevant health information, and any instructions the service has asked you to prepare.

## During the conversation

The professional may confirm identity, location, and how to reconnect if a call drops. Explain concerns in your own words and ask for clarification when something is unclear. Some assessments may not be possible remotely, and the professional may recommend an in-person visit or another service. A remote visit does not guarantee a particular outcome or eliminate the need for other care.

## Privacy and access

Use a private network and device when practical, and avoid recording the visit unless everyone involved has agreed and the service permits it. Ask who can see information shared through the platform and how to get a copy of visit notes. If language access, hearing support, or an interpreter is needed, request it ahead of time where possible.

## If something goes wrong

If the connection fails, use the backup contact instructions supplied by the care team. For an urgent or immediately dangerous situation, do not wait for a scheduled virtual appointment; contact local emergency services. This guide is general and cannot determine which type of care is right for an individual.

'+@disclaimer,N'General Health',N'telehealth,appointments,access',3,N'Dr. A. Demo',DATEADD(day,-36,@today),1,N'Draft',100.00),
    (N'Back pain: movement and posture',N'Article',N'Dr. B. Demo',N'back-pain-movement-and-posture',
     N'General information about everyday movement, workspace comfort, and reasons to seek professional attention for back concerns.',
     N'# Back pain: movement and posture

Back discomfort can have many causes, and this article cannot determine why someone is experiencing it. People''s bodies, work, and activity needs differ. A qualified health professional can help assess persistent or concerning symptoms and discuss suitable next steps for an individual.

## Comfortable movement

For many people, changing position from time to time is more comfortable than staying still for long periods. Short walks, gentle everyday movement, and breaks from a fixed posture may fit into a normal day. Choose movement that feels manageable, and stop if an activity causes sharp or worsening discomfort. There is no single exercise routine that suits everyone, and online examples should not be treated as a personal rehabilitation plan.

## Adjusting a workspace

Arrange frequently used items within comfortable reach. When sitting, supporting the feet and changing position periodically may make a workstation feel easier to use. When lifting an object, keep it close and avoid twisting while carrying if possible; ask for help with heavy or awkward loads. These practical ideas cannot prevent every injury or guarantee relief.

## Notice the pattern

It may help to note when discomfort started, what activities affect it, and whether it is changing. Share that information with a clinician, especially if symptoms keep returning, interfere with daily life, or are not improving. Seek urgent care for back pain after a serious injury, new weakness or numbness, difficulty controlling bladder or bowel function, fever with severe pain, or another alarming symptom.

## Get individualized guidance

Ask a professional which activities are appropriate and what warning signs matter in the specific situation. Do not use this general overview to delay care or to diagnose the cause. A thoughtful conversation can account for personal health history and day-to-day demands.

'+@disclaimer,N'General Health',N'back pain,movement,posture',3,N'Dr. B. Demo',DATEADD(day,-40,@today),1,N'Draft',90.00),
    (N'Webinar: Diabetes self-care 101',N'Webinar',N'Dr. A. Demo',N'webinar-diabetes-self-care-101',
     N'A practical, beginner-friendly session about daily routines, preparing questions, and working with a qualified care team.',
     N'# Webinar: Diabetes self-care 101

Fictional educator Dr. A. Demo leads this 45-minute general session on everyday routines and type 2 diabetes. This is not individual medical advice.

## Agenda

- 0-5 minutes: welcome, learning goals, and session limits.
- 5-15 minutes: routines for meals, movement, rest, and support.
- 15-25 minutes: preparing questions for a care professional.
- 25-35 minutes: common challenges and reliable local support.
- 35-45 minutes: audience questions and a recap for the care team.

Examples are fictional. Please do not share personal medical details in the group chat. Ask a qualified health professional about individual care plans or medicine questions. Attendance is not a substitute for an appointment.

'+@disclaimer,N'Diabetes',N'diabetes,webinar,self-care',45,N'Dr. A. Demo',DATEADD(day,-6,@today),1,N'Published',250.00),
    (N'Webinar: Mental wellness at work',N'Webinar',N'Dr. B. Demo',N'webinar-mental-wellness-at-work',
     N'A 40-minute educational discussion of everyday workplace stress, supportive communication, and routes to additional help.',
     N'# Webinar: Mental wellness at work

Fictional educator Dr. B. Demo hosts this 40-minute general session about everyday mental wellness at work. It is not individual assessment or therapy.

## Agenda

- 0-5 minutes: welcome, session boundaries, and workplace stress.
- 5-15 minutes: noticing stress patterns and taking breaks.
- 15-25 minutes: supportive communication and respectful boundaries.
- 25-33 minutes: seeking help and exploring confidential support.
- 33-40 minutes: audience questions and urgent-support reminders.

Examples are fictional; no real employers or organizations are discussed. Avoid sharing personal health details in the session. A qualified professional can discuss an individual concern privately.

'+@disclaimer,N'Mental Wellness',N'mental wellness,work,webinar',40,N'Dr. B. Demo',DATEADD(day,-10,@today),1,N'Published',230.00),
    (N'Post: 5 hydration myths',N'Post',N'Dr. A. Demo',N'post-five-hydration-myths',
     N'Five quick reminders about thirst, daily fluids, and why hydration needs are not identical for everyone.',
     N'# Post: 5 hydration myths

1. **Everyone needs the same amount.** Needs can vary with age, activity, weather, and health.
2. **Only plain water counts.** Other drinks and water-rich foods can contribute, though individual guidance may differ.
3. **Thirst is always a perfect guide.** It is useful, but some people may need tailored advice.
4. **More is always better.** Excessive fluid intake can be unsafe for some people.
5. **One rule fits every day.** Conditions and routines change.

Ask a qualified professional about fluid guidance if you have a health concern or have been given a specific plan. This short post is general education, not personal advice.

'+@disclaimer,N'General Health',N'hydration,health myths,wellbeing',1,N'Dr. A. Demo',DATEADD(day,-2,@today),1,N'Published',35.00),
    (N'Post: When to use telehealth vs urgent care',N'Post',N'Dr. B. Demo',N'post-telehealth-vs-urgent-care',
     N'A brief reminder that routine virtual visits and urgent services address different situations, with emergencies needing immediate local help.',
     N'# Post: When to use telehealth vs urgent care

Telehealth can be convenient for some scheduled questions, while an urgent care service may be better suited to concerns needing prompt in-person assessment. The right option depends on symptoms, location, and service availability; call a local health professional if uncertain.

For severe difficulty breathing, signs of stroke, major injury, or another immediate danger, contact local emergency services now rather than waiting for a virtual appointment. Follow any instructions from a qualified care team. This general post cannot triage or diagnose an individual.

'+@disclaimer,N'General Health',N'telehealth,urgent care,access',1,N'Dr. B. Demo',DATEADD(day,-1,@today),1,N'Draft',30.00);

    INSERT dbo.Content(title,type,author_doctor,slug,summary,body,category,tags,reading_minutes,
                       reviewed_by,last_reviewed,disclaimer_included,status,publish_date,cost_spent)
    SELECT title,type,author_doctor,slug,summary,body,category,tags,reading_minutes,
           reviewed_by,last_reviewed,disclaimer_included,status,
           CASE WHEN status=N'Published' THEN DATEADD(day,-(id*7%80),@today) END,cost_spent
    FROM (
        SELECT ROW_NUMBER() OVER (ORDER BY CASE slug
            WHEN N'seasonal-flu-prevention' THEN 1
            WHEN N'type-2-diabetes-everyday-habits' THEN 2
            WHEN N'understanding-blood-pressure-numbers' THEN 3
            WHEN N'sleep-hygiene-basics' THEN 4
            WHEN N'childhood-fever-when-to-call' THEN 5
            WHEN N'coping-with-everyday-stress' THEN 6
            WHEN N'sun-protection-and-skin-checks' THEN 7
            WHEN N'heart-healthy-eating-on-a-budget' THEN 8
            WHEN N'first-telehealth-visit' THEN 9
            WHEN N'back-pain-movement-and-posture' THEN 10
            WHEN N'webinar-diabetes-self-care-101' THEN 11
            WHEN N'webinar-mental-wellness-at-work' THEN 12
            WHEN N'post-five-hydration-myths' THEN 13
            WHEN N'post-telehealth-vs-urgent-care' THEN 14
        END) AS id,* FROM @content
    ) seeded;

    INSERT dbo.ComplianceChecks(content_id,[rule],passed)
    SELECT c.id,r.[rule],CASE WHEN c.slug=N'first-telehealth-visit' AND r.[rule]=N'Doctor-reviewed' THEN 0 ELSE 1 END
    FROM dbo.Content c CROSS JOIN @rules r;

    ;WITH DayOffsets AS (
        SELECT 0 AS day_offset
        UNION ALL
        SELECT day_offset+1 FROM DayOffsets WHERE day_offset<89
    ),
    Numbers AS (
        SELECT TOP (40) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS n
        FROM sys.all_objects a CROSS JOIN sys.all_objects b
    ),
    DailyCounts AS (
        SELECT d.day_offset,
               10+(d.day_offset*7%13)
               +CASE WHEN DATEDIFF(day,CONVERT(date,'19000101'),DATEADD(day,-d.day_offset,@today))%7 IN (5,6) THEN -3 ELSE 0 END
               +CASE WHEN d.day_offset IN (17,42,68,82) THEN 10 ELSE 0 END AS visit_count
        FROM DayOffsets d
    )
    INSERT dbo.Visitors(content_id,source,visit_date)
    SELECT c.id,CASE c.type WHEN N'Webinar' THEN N'Webinar' WHEN N'Post' THEN N'Social post' ELSE N'Doctor article' END,
           DATEADD(minute,480+((n.n*37+d.day_offset*19)%600),
                   CONVERT(datetime2(0),DATEADD(day,-d.day_offset,@today)))
    FROM DailyCounts d
    JOIN Numbers n ON n.n<=d.visit_count
    JOIN dbo.Content c ON c.slug=CASE (n.n+d.day_offset)%11
        WHEN 0 THEN N'seasonal-flu-prevention'
        WHEN 1 THEN N'type-2-diabetes-everyday-habits'
        WHEN 2 THEN N'understanding-blood-pressure-numbers'
        WHEN 3 THEN N'sleep-hygiene-basics'
        WHEN 4 THEN N'childhood-fever-when-to-call'
        WHEN 5 THEN N'coping-with-everyday-stress'
        WHEN 6 THEN N'sun-protection-and-skin-checks'
        WHEN 7 THEN N'heart-healthy-eating-on-a-budget'
        WHEN 8 THEN N'webinar-diabetes-self-care-101'
        WHEN 9 THEN N'webinar-mental-wellness-at-work'
        ELSE N'post-five-hydration-myths' END
    OPTION (MAXRECURSION 0);

    ;WITH DayOffsets AS (
        SELECT 0 AS day_offset
        UNION ALL
        SELECT day_offset+1 FROM DayOffsets WHERE day_offset<89
    ),
    Numbers AS (
        SELECT TOP (8) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS n
        FROM sys.all_objects a CROSS JOIN sys.all_objects b
    )
    INSERT dbo.Leads(content_id,name,email,consent_given,consent_date,created_at)
    SELECT c.id,CONCAT(N'Demo Person ',d.day_offset,N'-',n.n),
           CONCAT(N'demo-',d.day_offset,N'-',n.n,N'@example.com'),1,event_time,event_time
    FROM DayOffsets d
    JOIN Numbers n ON n.n<=1+(d.day_offset*5%4)+CASE WHEN d.day_offset IN (17,42,68,82) THEN 2 ELSE 0 END
    CROSS APPLY (SELECT DATEADD(minute,420+((n.n*53+d.day_offset*23)%720),
        CONVERT(datetime2(0),DATEADD(day,-d.day_offset,@today))) AS event_time) e
    JOIN dbo.Content c ON c.slug=CASE (n.n+d.day_offset)%10
        WHEN 0 THEN N'webinar-diabetes-self-care-101'
        WHEN 1 THEN N'webinar-mental-wellness-at-work'
        WHEN 2 THEN N'webinar-diabetes-self-care-101'
        WHEN 3 THEN N'webinar-mental-wellness-at-work'
        WHEN 4 THEN N'webinar-diabetes-self-care-101'
        WHEN 5 THEN N'seasonal-flu-prevention'
        WHEN 6 THEN N'type-2-diabetes-everyday-habits'
        WHEN 7 THEN N'understanding-blood-pressure-numbers'
        WHEN 8 THEN N'sleep-hygiene-basics'
        ELSE N'post-five-hydration-myths' END
    OPTION (MAXRECURSION 0);

    INSERT dbo.Bookings(lead_id,booking_date)
    SELECT l.id,DATEADD(minute,30+(l.id%240),l.created_at)
    FROM dbo.Leads l
    JOIN dbo.Content c ON c.id=l.content_id
    WHERE (c.type=N'Webinar' AND l.id%5<>0)
       OR (c.type=N'Article' AND l.id%3<>0)
       OR (c.type=N'Post' AND l.id%4=0);

    INSERT dbo.AuditLog(table_name,action,record_id,changed_at,details)
    SELECT N'Visitors',N'INSERT',CONVERT(NVARCHAR(100),id),visit_date,CONCAT(N'Demo visit from ',source)
    FROM dbo.Visitors;
    INSERT dbo.AuditLog(table_name,action,record_id,changed_at,details)
    SELECT N'Leads',N'INSERT',CONVERT(NVARCHAR(100),id),created_at,N'Demo lead captured with consent.'
    FROM dbo.Leads;
    INSERT dbo.AuditLog(table_name,action,record_id,changed_at,details)
    SELECT N'Bookings',N'INSERT',CONVERT(NVARCHAR(100),id),booking_date,N'Demo booking recorded.'
    FROM dbo.Bookings;
    INSERT dbo.AuditLog(table_name,action,record_id,changed_at,details)
    SELECT N'Content',N'PUBLISH',CONVERT(NVARCHAR(100),id),DATEADD(hour,10,CONVERT(datetime2(0),publish_date)),
           N'Demo content published after compliance checks.'
    FROM dbo.Content WHERE status=N'Published';
    INSERT dbo.AuditLog(table_name,action,record_id,changed_at,details)
    SELECT N'Content',N'DRAFT_SEEDED',CONVERT(NVARCHAR(100),id),DATEADD(hour,10,CONVERT(datetime2(0),@today)),
           N'Demo draft retained for editorial review.'
    FROM dbo.Content WHERE status=N'Draft';
END;
GO
